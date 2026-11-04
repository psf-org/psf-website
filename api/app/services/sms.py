from app.modules.notify import (
    normalize_many,
    normalize_to_local,
    send_sms,
    send_sms_raw,
)


async def send_sms_intouch_batch(
    phone_numbers: list[str], message: str, *, sender: str | None = None, **_
) -> dict:
    return await send_sms_raw(phone_numbers, message, sender=sender)


async def send_sms_intouch(phone_number: str, message: str) -> dict:
    r = await send_sms(phone_number, message)
    return (
        {"ok": True, "message_id": r.message_id or ""}
        if r.ok
        else {"ok": False, "message_id": None, "error": r.error}
    )


__all__ = [
    "normalize_to_local",
    "normalize_many",
    "send_sms_intouch_batch",
    "send_sms_intouch",
]
