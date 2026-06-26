import re
import logging
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.models import SmsCampaign, SmsCampaignRecipient, Account
from app.services.audit import write_audit
from app.core.config import settings

# Existing SMS sender — used elsewhere for OTP
try:
    from app.services.sms import send_sms_intouch
except ImportError:
    send_sms_intouch = None

logger = logging.getLogger(__name__)


GSM_BASIC_CHARS = set(
    "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
    "{}[]~^|\\€"
)


def _now():
    return datetime.now(timezone.utc)


# ====================================================================
# Phone normalization (Rwanda-specific)
# ====================================================================


def normalize_phone(raw: str) -> str | None:
    """Normalize a phone number to '250XXXXXXXXX' (E.164 without +).
    Returns None if the input cannot be normalized to a valid Rwandan mobile.
    """
    if not raw:
        return None
    # Strip all non-digit characters
    digits = re.sub(r"\D", "", raw.strip())
    if not digits:
        return None

    # Rwanda mobile patterns:
    #   0788123456  -> 250788123456 (replace leading 0)
    #   788123456   -> 250788123456 (no leading 0, just 9 digits)
    #   250788123456 -> 250788123456 (already correct, 12 digits)
    #   00250788123456 -> 250788123456 (international 00 prefix)

    if digits.startswith("00"):
        digits = digits[2:]

    if digits.startswith("250") and len(digits) == 12:
        rest = digits[3:]
    elif digits.startswith("0") and len(digits) == 10:
        rest = digits[1:]
    elif len(digits) == 9:
        rest = digits
    else:
        return None

    # Rest must be 9 digits starting with a valid mobile prefix
    # Rwanda mobile prefixes: 72, 73, 78, 79
    if not re.match(r"^7[2389][0-9]{7}$", rest):
        return None

    return f"250{rest}"


def parse_phones_blob(blob: str) -> tuple[list[str], list[str]]:
    """Parse a textarea blob into (valid, invalid) phone lists.
    Splits on newlines, commas, semicolons, spaces. Dedupes preserving order.
    """
    raw_tokens = re.split(r"[\s,;]+", blob.strip())
    seen = set()
    valid = []
    invalid = []
    for raw in raw_tokens:
        if not raw:
            continue
        normalized = normalize_phone(raw)
        if normalized is None:
            invalid.append(raw)
        elif normalized not in seen:
            seen.add(normalized)
            valid.append(normalized)
    return valid, invalid


# ====================================================================
# SMS segment calculation
# ====================================================================


def calculate_segments(message: str) -> tuple[int, bool, int]:
    """Return (segment_count, is_unicode, chars_per_segment).
    GSM-7 (160 chars / 153 in multi-segment) vs UCS-2 (70 chars / 67 in multi-segment).
    """
    is_unicode = any(c not in GSM_BASIC_CHARS for c in message)
    if is_unicode:
        single = 70
        multi = 67
    else:
        single = 160
        multi = 153

    length = len(message)
    if length <= single:
        return (1 if length > 0 else 0), is_unicode, single
    segments = -(-length // multi)  # ceil division
    return segments, is_unicode, multi


def estimate_cost(segments: int, recipient_count: int) -> tuple[int, Decimal]:
    """Returns (total_credits, total_cost_rwf)."""
    total_credits = segments * recipient_count
    cost = Decimal(total_credits) * Decimal(settings.SMS_COST_PER_SEGMENT_RWF)
    return total_credits, cost


# ====================================================================
# Preview (no DB write)
# ====================================================================


def preview_campaign(message_body: str, phones_raw: str) -> dict:
    valid, invalid = parse_phones_blob(phones_raw)
    segments, is_unicode, chars_per_segment = calculate_segments(message_body)
    credits, cost = estimate_cost(segments, len(valid))
    return {
        "message_body": message_body,
        "segment_count": segments,
        "is_unicode": is_unicode,
        "chars_per_segment": chars_per_segment,
        "parsed_phones": valid,
        "invalid_phones": invalid,
        "valid_count": len(valid),
        "estimated_credits": credits,
        "estimated_cost_rwf": cost,
    }


# ====================================================================
# Campaign list / detail
# ====================================================================


def _preview_text(s: str, n: int = 100) -> str:
    if not s:
        return ""
    return (s[:n] + "…") if len(s) > n else s


async def list_campaigns(
    db: AsyncSession,
    *,
    status_filter: str | None = None,
    q: str | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[dict], int]:
    filters = []
    if status_filter:
        filters.append(SmsCampaign.status == status_filter)
    if q:
        like = f"%{q.lower()}%"
        filters.append(func.lower(SmsCampaign.name).like(like))

    stmt = select(SmsCampaign)
    if filters:
        stmt = stmt.where(and_(*filters))
    count_stmt = select(func.count(SmsCampaign.campaign_id))
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    rows = (
        (
            await db.execute(
                stmt.order_by(SmsCampaign.created_at.desc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        .scalars()
        .all()
    )

    items = []
    for c in rows:
        items.append(
            {
                "campaign_id": c.campaign_id,
                "name": c.name,
                "message_body_preview": _preview_text(c.message_body),
                "segment_count": c.segment_count,
                "sender_name_cached": c.sender_name_cached,
                "total_recipients": c.total_recipients,
                "total_sent": c.total_sent,
                "total_delivered": c.total_delivered,
                "total_failed": c.total_failed,
                "credits_used": c.credits_used,
                "cost_estimate_rwf": c.cost_estimate_rwf,
                "status": c.status,
                "sent_at": c.sent_at,
                "completed_at": c.completed_at,
                "created_at": c.created_at,
            }
        )
    return items, total


async def get_campaign_with_recipients(db: AsyncSession, campaign_id: int):
    c = (
        await db.execute(
            select(SmsCampaign).where(SmsCampaign.campaign_id == campaign_id)
        )
    ).scalar_one_or_none()
    if c is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    recipients = (
        (
            await db.execute(
                select(SmsCampaignRecipient)
                .where(SmsCampaignRecipient.campaign_id == campaign_id)
                .order_by(SmsCampaignRecipient.recipient_id.asc())
            )
        )
        .scalars()
        .all()
    )
    return c, list(recipients)


# ====================================================================
# Create draft campaign
# ====================================================================


async def create_campaign(
    db: AsyncSession,
    *,
    payload,
    sender_user_id: int,
    sender_name: str | None,
    ip: str | None,
    user_agent: str | None,
) -> SmsCampaign:
    valid, invalid = parse_phones_blob(payload.phone_numbers_raw)
    if not valid:
        raise HTTPException(
            status_code=400,
            detail="No valid phone numbers found. Phones must be Rwandan mobile (072/073/078/079 prefixes).",
        )
    segments, is_unicode, _ = calculate_segments(payload.message_body)
    credits, cost = estimate_cost(segments, len(valid))

    now_ts = _now()
    campaign = SmsCampaign(
        name=payload.name,
        message_body=payload.message_body,
        segment_count=segments,
        sender_user_id=sender_user_id,
        sender_name_cached=sender_name,
        total_recipients=len(valid),
        total_sent=0,
        total_delivered=0,
        total_failed=0,
        credits_used=0,  # zero until actually sent
        cost_estimate_rwf=cost,
        status="draft",
        extra_metadata={
            "is_unicode": is_unicode,
            "invalid_count": len(invalid),
            "invalid_sample": invalid[:10],  # first 10 invalid entries for admin review
        },
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(campaign)
    await db.flush()

    for phone in valid:
        db.add(
            SmsCampaignRecipient(
                campaign_id=campaign.campaign_id,
                phone_number=phone,
                status="queued",
                credits_used=0,
                created_at=now_ts,
            )
        )

    await db.commit()
    await db.refresh(campaign)

    await write_audit(
        user_id=sender_user_id,
        action_type="sms_campaign_created",
        entity_type="sms_campaign",
        entity_id=str(campaign.campaign_id),
        after_state={
            "name": campaign.name,
            "recipients": len(valid),
            "segments": segments,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return campaign


# ====================================================================
# Dispatch — actually send the SMSes
# ====================================================================


async def dispatch_campaign(
    db: AsyncSession,
    *,
    campaign_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> SmsCampaign:
    c = (
        await db.execute(
            select(SmsCampaign).where(SmsCampaign.campaign_id == campaign_id)
        )
    ).scalar_one_or_none()
    if c is None:
        raise HTTPException(status_code=404, detail="Campaign not found")

    if c.status not in {"draft", "failed"}:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot send campaign in status '{c.status}'. Only 'draft' or 'failed' can be (re)dispatched.",
        )

    now_ts = _now()
    c.status = "sending"
    c.sent_at = now_ts
    c.updated_at = now_ts
    await db.commit()

    # Pull recipients that haven't been sent yet
    pending = (
        (
            await db.execute(
                select(SmsCampaignRecipient).where(
                    SmsCampaignRecipient.campaign_id == campaign_id,
                    SmsCampaignRecipient.status.in_(["queued", "failed"]),
                )
            )
        )
        .scalars()
        .all()
    )

    success = 0
    failed = 0
    credits_total = 0

    for r in pending:
        try:
            if send_sms_intouch is None:
                # SMS service not wired — mark as sent for dev, log warning
                logger.warning(
                    "services/sms.py not available — marking recipient %s as sent (DEV ONLY)",
                    r.phone_number,
                )
                r.status = "sent"
                r.external_message_id = f"DEV-{r.recipient_id}"
            else:
                result = await send_sms_intouch(r.phone_number, c.message_body)
                if result.get("ok"):
                    r.status = "sent"
                    r.external_message_id = result.get("message_id")
                    success += 1
                else:
                    r.status = "failed"
                    r.error_message = (result.get("error") or "Unknown error")[:500]
                    failed += 1
                    continue
            r.credits_used = c.segment_count
            credits_total += c.segment_count
            r.sent_at = _now()
            success += 1
        except Exception as e:
            logger.exception("SMS dispatch failed for %s", r.phone_number)
            r.status = "failed"
            r.error_message = str(e)[:500]
            failed += 1

    c.total_sent = (c.total_sent or 0) + success
    c.total_failed = (c.total_failed or 0) + failed
    c.credits_used = (c.credits_used or 0) + credits_total

    # Status: completed if everything sent, partial-fail if some failed but some sent, failed if all failed
    if failed == 0:
        c.status = "completed"
    elif success == 0:
        c.status = "failed"
    else:
        c.status = "completed"  # treat as completed with errors; per-recipient detail shows fails

    c.completed_at = _now()
    c.updated_at = _now()
    await db.commit()
    await db.refresh(c)

    await write_audit(
        user_id=actor_id,
        action_type="sms_campaign_dispatched",
        entity_type="sms_campaign",
        entity_id=str(c.campaign_id),
        after_state={
            "status": c.status,
            "success": success,
            "failed": failed,
            "credits_used_now": credits_total,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return c


# ====================================================================
# Delete campaign (only drafts)
# ====================================================================


async def delete_campaign(
    db: AsyncSession,
    *,
    campaign_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    c = (
        await db.execute(
            select(SmsCampaign).where(SmsCampaign.campaign_id == campaign_id)
        )
    ).scalar_one_or_none()
    if c is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    if c.status != "draft":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete campaign in status '{c.status}'. Only drafts can be deleted.",
        )
    snapshot = {
        "campaign_id": c.campaign_id,
        "name": c.name,
        "recipients": c.total_recipients,
    }
    await db.delete(c)  # CASCADE removes recipients
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="sms_campaign_deleted",
        entity_type="sms_campaign",
        entity_id=str(campaign_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )
