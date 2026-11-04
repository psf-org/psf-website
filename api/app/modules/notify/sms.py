import math
from dataclasses import dataclass, field
from typing import Protocol

import httpx

from app.core.config import settings
from app.core.logging import log
from app.modules.notify.phone import normalize_many

GSM7 = set(
    "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà"
)
GSM7_EXT = set("^{}\\[~]|€")


def sms_segments(message: str) -> int:
    if not message:
        return 0
    if all(c in GSM7 or c in GSM7_EXT for c in message):
        units = sum(2 if c in GSM7_EXT else 1 for c in message)
        return 1 if units <= 160 else math.ceil(units / 153)
    units = len(message.encode("utf-16-le")) // 2
    return 1 if units <= 70 else math.ceil(units / 67)


def sms_cost_rwf(message: str, recipients: int) -> int:
    return sms_segments(message) * recipients * settings.SMS_COST_PER_SEGMENT_RWF


@dataclass
class SmsResult:
    ok: bool
    recipients: list[str] = field(default_factory=list)
    invalid: list[str] = field(default_factory=list)
    message_id: str | None = None
    error: str | None = None
    raw: dict = field(default_factory=dict)


class SmsProvider(Protocol):
    name: str

    async def send_raw(
        self, recipients: list[str], message: str, sender: str
    ) -> dict: ...


class IntouchProvider:
    name = "intouch"

    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._transport = transport

    async def send_raw(self, recipients: list[str], message: str, sender: str) -> dict:
        if not (settings.INTOUCH_SMS_USERNAME and settings.INTOUCH_SMS_PASSWORD):
            return {"success": False, "error": "InTouch credentials not configured"}
        payload = {
            "recipients": ",".join(recipients),
            "message": message,
            "sender": sender,
            "dlrurl": settings.INTOUCH_SMS_DLR_URL,
            "type": "unicode",
            "concat": "1",
        }
        try:
            async with httpx.AsyncClient(
                timeout=settings.INTOUCH_SMS_TIMEOUT_SECONDS, transport=self._transport
            ) as client:
                r = await client.post(
                    settings.INTOUCH_SMS_API_URL,
                    data=payload,
                    auth=(settings.INTOUCH_SMS_USERNAME, settings.INTOUCH_SMS_PASSWORD),
                    headers={"Accept-Charset": "UTF-8"},
                )
        except httpx.HTTPError as e:
            log.error("sms.intouch.http_error", error=str(e))
            return {"success": False, "error": f"HTTP error: {type(e).__name__}"}
        try:
            data = r.json()
        except ValueError:
            log.error("sms.intouch.non_json", status=r.status_code, body=r.text[:300])
            return {
                "success": False,
                "error": f"Non-JSON response (status {r.status_code})",
                "_http_status": r.status_code,
            }
        if not isinstance(data, dict):
            data = {
                "success": False,
                "error": "Unexpected response shape",
                "response": data,
            }
        data["_http_status"] = r.status_code
        return data


class LogProvider:
    name = "log"

    async def send_raw(self, recipients: list[str], message: str, sender: str) -> dict:
        log.info(
            "sms.log_provider",
            sender=sender,
            recipients=len(recipients),
            segments=sms_segments(message),
        )
        return {
            "success": True,
            "response_code": "log",
            "response_message": "logged, not sent",
        }


class DisabledProvider:
    name = "disabled"

    async def send_raw(self, recipients: list[str], message: str, sender: str) -> dict:
        return {
            "success": False,
            "error": "SMS sending is disabled (SMS_PROVIDER=disabled)",
        }


_override: SmsProvider | None = None


def get_sms_provider() -> SmsProvider:
    if _override is not None:
        return _override
    return {
        "intouch": IntouchProvider,
        "log": LogProvider,
        "disabled": DisabledProvider,
    }[settings.SMS_PROVIDER]()


def set_sms_provider(provider: SmsProvider | None) -> None:
    global _override
    _override = provider


def _message_id(raw: dict) -> str | None:
    v = raw.get("response_code") or raw.get("messageid") or raw.get("id")
    return str(v) if v not in (None, "") else None


def _error(raw: dict) -> str:
    return str(
        raw.get("response_message") or raw.get("error") or raw.get("message") or raw
    )[:300]


async def send_sms_raw(
    phones: list[str], message: str, *, sender: str | None = None
) -> dict:
    valid, invalid = normalize_many(phones)
    if not valid:
        return {
            "success": False,
            "error": "No valid recipients after normalization",
            "invalid": invalid,
            "_normalized_recipients": [],
            "_invalid_input": invalid,
        }
    raw = await get_sms_provider().send_raw(
        valid, message, sender or settings.INTOUCH_SMS_SENDER or "PSF"
    )
    raw["_normalized_recipients"] = valid
    raw["_invalid_input"] = invalid
    return raw


async def send_sms(
    phones: str | list[str], message: str, *, sender: str | None = None
) -> SmsResult:
    targets = [phones] if isinstance(phones, str) else list(phones)
    raw = await send_sms_raw(targets, message, sender=sender)
    ok = raw.get("success") is True
    return SmsResult(
        ok=ok,
        recipients=raw.get("_normalized_recipients", []),
        invalid=raw.get("_invalid_input", []),
        message_id=_message_id(raw) if ok else None,
        error=None if ok else _error(raw),
        raw=raw,
    )
