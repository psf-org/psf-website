import secrets
import time
from collections import defaultdict, deque
from datetime import datetime, timezone

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Cluster, Association
from app.models.inbox import InboxMessage  # adjust import to your inbox module path
from app.models.newsletter_subscriber import NewsletterSubscriber


# Static configuration. Adjust over time.
PSF_FOUNDED_YEAR = 1999
MEMBER_COUNT_FALLBACK = 3500  # until members.psf.org.rw exposes a count endpoint


# ----------------------------------------------------------------
# Stats overview
# ----------------------------------------------------------------


async def fetch_stats_overview(db: AsyncSession) -> dict:
    cluster_count = (
        await db.execute(
            select(func.count(Cluster.cluster_id)).where(Cluster.status == "active")
        )
    ).scalar_one()

    association_count = (
        await db.execute(
            select(func.count(Association.association_id)).where(
                Association.status == "active"
            )
        )
    ).scalar_one()

    return {
        "member_count": MEMBER_COUNT_FALLBACK,
        "member_count_is_static": True,
        "cluster_count": int(cluster_count or 0),
        "association_count": int(association_count or 0),
        "years_active": datetime.now(timezone.utc).year - PSF_FOUNDED_YEAR,
    }


# ----------------------------------------------------------------
# Public testimonials
# ----------------------------------------------------------------


def _rating(meta: dict | None) -> int | None:
    try:
        r = int((meta or {}).get("rating"))
    except (TypeError, ValueError):
        return None
    return r if 1 <= r <= 5 else None


async def fetch_public_testimonials(db: AsyncSession, limit: int = 10) -> list[dict]:
    """Approved testimonials from inbox_messages."""
    rows = (
        (
            await db.execute(
                select(InboxMessage)
                .where(InboxMessage.is_testimonial_approved.is_(True))
                .order_by(InboxMessage.testimonial_approved_at.desc().nullslast(), InboxMessage.submitted_at.desc())
                .limit(limit)
            )
        )
        .scalars()
        .all()
    )
    return [
        {
            "testimonial_id": m.message_id,
            "submitter_name": m.submitter_name,
            "submitter_organization": m.submitter_organization,
            "body": (m.testimonial_display_text or m.body)[:600],
            "rating": _rating(m.extra_metadata),
            "submitted_at": m.submitted_at.isoformat() if m.submitted_at else "",
        }
        for m in rows
    ]


# ----------------------------------------------------------------
# Newsletter subscribe (with a tiny in-memory rate limit)
# ----------------------------------------------------------------

_SUBSCRIBE_RATE: dict[str, deque] = defaultdict(deque)
_RATE_WINDOW_SEC = 60
_RATE_MAX_PER_IP = 5


def _rate_limit_ok(ip: str) -> bool:
    now = time.time()
    bucket = _SUBSCRIBE_RATE[ip]
    while bucket and bucket[0] < now - _RATE_WINDOW_SEC:
        bucket.popleft()
    if len(bucket) >= _RATE_MAX_PER_IP:
        return False
    bucket.append(now)
    return True


def _make_token() -> str:
    return secrets.token_urlsafe(48)


async def subscribe_newsletter(
    db: AsyncSession,
    *,
    email: str,
    full_name: str | None,
    language: str,
    categories: list[str],
    source_url: str | None,
    ip_address: str | None,
    user_agent: str | None,
) -> dict:
    # Rate limit
    if ip_address and not _rate_limit_ok(ip_address):
        return {
            "ok": False,
            "message": "Too many requests. Please try again in a minute.",
            "subscriber_id": None,
        }

    email_lc = email.strip().lower()

    existing = (
        await db.execute(
            select(NewsletterSubscriber).where(
                func.lower(NewsletterSubscriber.email) == email_lc
            )
        )
    ).scalar_one_or_none()

    if existing:
        # Resubscribe path
        if existing.status == "unsubscribed":
            existing.status = "active"
            existing.unsubscribed_at = None
            existing.unsubscribe_reason = None
            existing.language = language
            existing.categories = categories or existing.categories
            existing.full_name = full_name or existing.full_name
            existing.updated_at = datetime.now(timezone.utc)
            await db.commit()
            return {
                "ok": True,
                "message": "Welcome back — you're subscribed again.",
                "subscriber_id": existing.subscriber_id,
            }
        elif existing.status == "active":
            return {
                "ok": True,
                "message": "You're already subscribed.",
                "subscriber_id": existing.subscriber_id,
            }
        else:
            # pending or bounced — update + bump to active in v1 (skip double-opt-in confirmation flow for now)
            existing.status = "active"
            existing.language = language
            existing.categories = categories or existing.categories
            existing.full_name = full_name or existing.full_name
            existing.updated_at = datetime.now(timezone.utc)
            await db.commit()
            return {
                "ok": True,
                "message": "Subscription confirmed.",
                "subscriber_id": existing.subscriber_id,
            }

    # New subscriber
    sub = NewsletterSubscriber(
        email=email,
        full_name=full_name,
        status="active",  # v1: skip double-opt-in confirm flow
        language=language,
        categories=categories or ["general"],
        source="website",
        source_url=source_url,
        ip_address=ip_address,
        user_agent=user_agent,
        unsubscribe_token=_make_token(),
        confirmation_token=_make_token(),  # for future double-opt-in
        extra_metadata={},
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )
    db.add(sub)
    await db.commit()
    await db.refresh(sub)
    return {
        "ok": True,
        "message": "Subscribed. Welcome to the PSF mailing list.",
        "subscriber_id": sub.subscriber_id,
    }


async def unsubscribe_newsletter(
    db: AsyncSession,
    *,
    token: str,
    reason: str | None,
) -> bool:
    sub = (
        await db.execute(
            select(NewsletterSubscriber).where(
                NewsletterSubscriber.unsubscribe_token == token
            )
        )
    ).scalar_one_or_none()
    if sub is None:
        return False
    sub.status = "unsubscribed"
    sub.unsubscribed_at = datetime.now(timezone.utc)
    sub.unsubscribe_reason = reason
    sub.updated_at = datetime.now(timezone.utc)
    await db.commit()
    return True
