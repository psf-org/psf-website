"""Business Connect notifications.

SMS is the primary channel: of the 175 confirmed 2026 exhibitors, 79% have a
phone number and only 27% have an email. Every message here goes out by SMS;
email is a bonus that fires only when an address exists AND email is enabled.

Nothing in this module may raise. A failed notification must never roll back
the meeting or request that triggered it.
"""

import logging

from app.core.config import settings
from app.services.sms import send_sms_intouch

logger = logging.getLogger(__name__)

# Public site origin, used to build the tap-to-respond links sent by SMS.
PUBLIC_BASE = getattr(settings, "PUBLIC_SITE_URL", "http://localhost:3001").rstrip("/")

# Flip to True once SMTP is configured and _send_email is implemented.
EMAIL_ENABLED = getattr(settings, "BC_EMAIL_ENABLED", False)


# ---------------------------------------------------------------------------
# Templates. Only 'en' is written today; _t() falls back to English, so adding
# 'rw'/'fr' keys later needs no code change.
#
# Keep SMS bodies under ~300 chars: InTouch concatenates longer messages and
# each part is billed separately.
# ---------------------------------------------------------------------------
TEMPLATES = {
    "request_received": {
        "en": (
            "PSF Business Connect: {requester} ({country}) would like to meet you. "
            "Subject: {subject}. Accept or decline here: {link}"
        ),
    },
    "request_sent": {
        "en": (
            "PSF Business Connect: your request to {target} was sent (ref {ref}). "
            "We'll text you as soon as they reply."
        ),
    },
    "request_accepted": {
        "en": (
            "PSF Business Connect: {target} accepted your meeting request (ref {ref}). "
            "PSF is confirming a time and venue."
        ),
    },
    "request_declined": {
        "en": (
            "PSF Business Connect: {target} is unable to meet at this time (ref {ref}). "
            "You can browse other businesses at {base}/connect"
        ),
    },
    "meeting_scheduled": {
        "en": (
            "PSF CONFIRMED: meeting with {other}, {when} at {venue}. "
            "Ref {ref} - show this code at the desk."
        ),
    },
    "meeting_reminder": {
        "en": "PSF reminder: your meeting with {other} is {when} at {venue}. Ref {ref}.",
    },
    "meeting_cancelled": {
        "en": "PSF: your meeting with {other} (ref {ref}) has been cancelled. We'll be in touch.",
    },
    "profile_verified": {
        "en": (
            "PSF Business Connect: {name} is now live in the directory. "
            "Manage your profile and requests here: {link}"
        ),
    },
}


def _t(key: str, lang: str | None, **kwargs) -> str:
    bundle = TEMPLATES.get(key, {})
    template = bundle.get(lang or "en") or bundle.get("en") or ""
    return template.format(**kwargs)


async def _send_sms(phone: str | None, message: str) -> bool:
    """Send one SMS. Swallows every failure by design."""
    if not phone or not message:
        return False
    try:
        result = await send_sms_intouch(phone_number=phone, message=message)
        ok = bool(result.get("ok"))
        if not ok:
            logger.warning(
                "business_connect sms failed (%s): %s", phone, result.get("error")
            )
        return ok
    except Exception as exc:  # noqa: BLE001
        logger.warning("business_connect sms raised (%s): %s", phone, exc)
        return False


async def _send_email(email: str | None, subject: str, body: str) -> bool:
    """Email hook — intentionally inert until SMTP is configured.

    To enable: implement the send here (aiosmtplib or your provider's API),
    then set BC_EMAIL_ENABLED = True in settings. Every call site already
    passes a sensible subject and body, so nothing else needs to change.
    """
    if not EMAIL_ENABLED or not email:
        return False
    logger.info("business_connect email (not yet configured) -> %s: %s", email, subject)
    return False


async def _notify(
    profile, *, sms: str, email_subject: str = "PSF Business Connect"
) -> None:
    """SMS always; email too when it's switched on and an address exists."""
    await _send_sms(getattr(profile, "phone", None), sms)
    await _send_email(getattr(profile, "email", None), email_subject, sms)


# ---------------------------------------------------------------------------
# Events
# ---------------------------------------------------------------------------


async def notify_request_created(*, req, requester, target) -> None:
    """A asked to meet B. B gets the tap-to-respond link — this is the
    willingness gate, so the link matters more than anything else we send."""
    link = f"{PUBLIC_BASE}/connect/respond/{req.response_token}"
    await _notify(
        target,
        sms=_t(
            "request_received",
            target.preferred_language,
            requester=requester.display_name,
            country=requester.country,
            subject=req.subject[:60],
            link=link,
        ),
        email_subject=f"{requester.display_name} would like to meet you",
    )
    await _notify(
        requester,
        sms=_t(
            "request_sent",
            requester.preferred_language,
            target=target.display_name,
            ref=req.reference_code,
        ),
        email_subject=f"Request sent to {target.display_name}",
    )


async def notify_request_response(*, req, requester, target) -> None:
    """B accepted or declined. Only the requester needs to hear about it."""
    accepted = req.status == "accepted"
    await _notify(
        requester,
        sms=_t(
            "request_accepted" if accepted else "request_declined",
            requester.preferred_language,
            target=target.display_name,
            ref=req.reference_code,
            base=PUBLIC_BASE,
        ),
        email_subject=(
            f"{target.display_name} accepted your meeting request"
            if accepted
            else f"{target.display_name} declined your meeting request"
        ),
    )


async def notify_meeting_scheduled(
    *, meeting, requester, target, venue_name: str | None
) -> None:
    when = meeting.starts_at.strftime("%a %d %b, %H:%M")
    place = venue_name or ("Online" if meeting.mode == "virtual" else "TBC")
    for who, other in ((requester, target), (target, requester)):
        await _notify(
            who,
            sms=_t(
                "meeting_scheduled",
                who.preferred_language,
                other=other.display_name,
                when=when,
                venue=place,
                ref=meeting.reference_code,
            ),
            email_subject=f"Meeting confirmed with {other.display_name}",
        )


async def notify_meeting_reminder(
    *, meeting, requester, target, venue_name: str | None
) -> None:
    """Called by a future scheduled job — the templates and call signature are
    ready so wiring a cron/APScheduler task later is a one-liner."""
    when = meeting.starts_at.strftime("%a %d %b, %H:%M")
    place = venue_name or ("Online" if meeting.mode == "virtual" else "TBC")
    for who, other in ((requester, target), (target, requester)):
        await _notify(
            who,
            sms=_t(
                "meeting_reminder",
                who.preferred_language,
                other=other.display_name,
                when=when,
                venue=place,
                ref=meeting.reference_code,
            ),
            email_subject=f"Reminder: meeting with {other.display_name}",
        )


async def notify_meeting_cancelled(*, meeting, requester, target) -> None:
    for who, other in ((requester, target), (target, requester)):
        await _notify(
            who,
            sms=_t(
                "meeting_cancelled",
                who.preferred_language,
                other=other.display_name,
                ref=meeting.reference_code,
            ),
            email_subject=f"Meeting with {other.display_name} cancelled",
        )


async def notify_profile_verified(*, profile) -> None:
    """Their profile is live — send the self-service link so they can edit it
    and see incoming requests without needing an account."""
    link = f"{PUBLIC_BASE}/connect/manage/{profile.manage_token}"
    await _notify(
        profile,
        sms=_t(
            "profile_verified",
            profile.preferred_language,
            name=profile.display_name,
            link=link,
        ),
        email_subject="Your PSF Business Connect profile is live",
    )
