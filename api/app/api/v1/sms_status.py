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
    return {"provider": settings.SMS_PROVIDER, "credentials": creds, "live": live,
            "sender": settings.INTOUCH_SMS_SENDER, "note": note}
