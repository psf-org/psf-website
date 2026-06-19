import httpx
from app.core.config import settings
from app.core.logging import log


class SMSException(Exception):
    pass


def format_phone(phone: str) -> str:
    cleaned = phone.strip().replace(" ", "").replace("-", "")
    if cleaned.startswith("+"):
        return cleaned
    if cleaned.startswith("250"):
        return f"+{cleaned}"
    if cleaned.startswith("0"):
        return f"+250{cleaned[1:]}"
    if len(cleaned) == 9 and cleaned.isdigit():
        return f"+250{cleaned}"
    return cleaned


def mask_phone(phone: str) -> str:
    formatted = format_phone(phone)
    if len(formatted) < 8:
        return "***"
    return formatted[:6] + "****" + formatted[-3:]


async def send_sms(phone: str, message: str, sender: str | None = None) -> dict:
    if not settings.INTOUCH_SMS_USERNAME or not settings.INTOUCH_SMS_PASSWORD:
        if settings.APP_ENV == "development":
            log.warning(
                "sms.dev_mode_no_creds", phone=format_phone(phone), message=message
            )
            print("\n" + "=" * 60)
            print(f"[DEV SMS — credentials not set, NOT actually sent]")
            print(f"To:      {format_phone(phone)}")
            print(f"Message: {message}")
            print("=" * 60 + "\n")
            return {"success": True, "dev_mock": True}
        raise SMSException("InTouch SMS credentials not configured")

    payload = {
        "recipients": format_phone(phone),
        "message": message,
        "sender": sender or settings.INTOUCH_SMS_SENDER,
        "dlrurl": settings.INTOUCH_SMS_DLR_URL,
    }

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                settings.INTOUCH_SMS_URL,
                data=payload,
                auth=(settings.INTOUCH_SMS_USERNAME, settings.INTOUCH_SMS_PASSWORD),
            )
            result = response.json()

            if not result.get("success"):
                error_msg = result.get("message", "Unknown error")
                log.error(
                    "sms.api_rejected", phone=payload["recipients"], error=error_msg
                )
                raise SMSException(f"SMS sending failed: {error_msg}")

            log.info("sms.sent", phone=payload["recipients"])
            return {"success": True, "details": result}
    except httpx.RequestError as e:
        log.error("sms.request_failed", error=str(e))
        raise SMSException(f"SMS API request failed: {e}")


async def send_otp_sms(phone: str, code: str) -> dict:
    message = (
        f"Your PSF Accounts verification code is: {code}. "
        f"Valid for {settings.OTP_EXPIRE_MINUTES} minutes. Do not share this code."
    )
    return await send_sms(phone, message)
