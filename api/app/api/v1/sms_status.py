"""GUIDE-023: does SMS really leave this server? Shown on the SMS pages so a "completed" campaign in test mode
(laptop: SMS_PROVIDER=log) is never taken for SMS that reached phones. Returns no secret."""
from fastapi import APIRouter, Depends

from app.api.deps import require_privilege
from app.core.config import settings
from app.models import Account

router = APIRouter(prefix="/admin/sms-status", tags=["admin-sms"])


@router.get("")
async def sms_status(_: Account = Depends(require_privilege("sms_send"))):
    creds = bool(settings.INTOUCH_SMS_USERNAME and settings.INTOUCH_SMS_PASSWORD)
    live = settings.SMS_PROVIDER == "intouch" and creds
    if live:
        note = "SMS go out through InTouch."
    elif settings.SMS_PROVIDER == "intouch":
        note = "SMS_PROVIDER=intouch but the InTouch username or password is missing in api/.env: nothing can be sent."
    else:
        note = (f"Test mode (SMS_PROVIDER={settings.SMS_PROVIDER}): messages are only written to the API log, "
                "nobody receives them.")
    blocked = None
    if settings.SMS_PROVIDER == "intouch":
        from app.modules.notify import intouch_guard
        try:
            intouch_guard.credentials()
        except intouch_guard.Refused as e:
            blocked, live = e.reason, False
            note = e.reason
    return {"provider": settings.SMS_PROVIDER, "credentials": creds, "live": live,
            "sender": settings.INTOUCH_SMS_SENDER, "note": note, "paused": blocked,
            "can_resume": bool(blocked and blocked.startswith("SMS paused"))}


@router.post("/resume")
async def sms_resume(user: Account = Depends(require_privilege("sms_send"))):
    """GUIDE-029: after InTouch confirms the account is unblocked (same password): allow ONE new try."""
    from fastapi import HTTPException as _H
    from app.core.logging import log as _log
    from app.modules.notify import intouch_guard
    if user.role_code != "R01":
        raise _H(403, "Only the IT super admin can resume SMS.")
    done = intouch_guard.resume()
    _log.warning("sms.intouch.resumed", by=user.username, was_paused=done)
    return {"ok": True, "was_paused": done,
            "message": "Resumed: the next SMS tries InTouch once. If it is refused again, it pauses again."}


# ---- GUIDE-025: the "PSF test" flow from the dashboard ------------------------------------------------------------
# Sends ONE real SMS through InTouch to one number, even on the laptop (SMS_PROVIDER=log), exactly like
# `tools/sms_test.py <number> "<text>" --live`. Campaigns still follow SMS_PROVIDER. Max 5 tests per user per 10 min.
import time  # noqa: E402

from fastapi import HTTPException  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402

from app.modules.notify import sms as sms_mod  # noqa: E402
from app.modules.notify.phone import normalize_many  # noqa: E402

_TESTS: dict[int, list[float]] = {}


class SmsTestIn(BaseModel):
    phone: str = Field(min_length=9, max_length=20)
    message: str = Field(default="PSF test", min_length=1, max_length=480)


@router.post("/test")
async def sms_test(body: SmsTestIn, user: Account = Depends(require_privilege("sms_send"))):
    now = time.monotonic()
    recent = [t for t in _TESTS.get(user.user_id, []) if now - t < 600]
    if len(recent) >= 5:
        raise HTTPException(429, "Five test SMS in 10 minutes: wait a little.")
    if not (settings.INTOUCH_SMS_USERNAME and settings.INTOUCH_SMS_PASSWORD):
        raise HTTPException(400, "InTouch username or password missing in api/.env.")
    valid, _ = normalize_many([body.phone])
    if len(valid) != 1:
        raise HTTPException(422, "Not a Rwandan mobile number (07xxxxxxxx).")
    text = sms_mod.prepare_message(body.message)
    provider = sms_mod._override or sms_mod.IntouchProvider()
    raw = await provider.send_raw(valid, text, settings.INTOUCH_SMS_SENDER or "PSF")
    _TESTS[user.user_id] = recent + [now]
    ok = raw.get("success") is True
    status = (raw.get("details") or [{}])[0].get("status") if isinstance(raw.get("details"), list) else None
    return {"ok": ok, "to": valid[0], "status": status,
            "message": ("Accepted by InTouch (status Q = queued; it arrives within a minute)." if ok
                        else f"Not sent: {raw.get('response_message') or raw.get('error') or 'InTouch refused it'}")}
