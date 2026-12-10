import asyncio
import math
import re
from dataclasses import dataclass, field
from typing import Protocol

import httpx

from app.core.config import settings
from app.core.logging import log
from app.modules.notify import intouch_guard
from app.modules.notify.phone import normalize_many

GSM7 = set("@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà")
GSM7_EXT = set("^{}\\[~]|€")


_INVISIBLE = re.compile("[\u200b\u200c\u200d\u2060\ufeff\u00ad]")
_SPACES = re.compile(r"[ \t\u00a0]+")


def prepare_message(message: str) -> str:
    """Text exactly as it goes to the phone. Windows line breaks (\\r\\n) from the browser textarea became two
    breaks or a lost line on some handsets; invisible characters copied from Word/WhatsApp forced odd encodings.
    Keeps every line, keeps one blank line between paragraphs, keeps accents and Kinyarwanda apostrophes."""
    text = (message or "").replace("\r\n", "\n").replace("\r", "\n")
    text = _INVISIBLE.sub("", text)
    lines = [_SPACES.sub(" ", line).strip() for line in text.split("\n")]
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def is_gsm7(message: str) -> bool:
    return all(c in GSM7 or c in GSM7_EXT for c in message)


def sms_segments(message: str) -> int:
    message = prepare_message(message)
    if not message:
        return 0
    if not settings.INTOUCH_SMS_ALWAYS_UNICODE and all(c in GSM7 or c in GSM7_EXT for c in message):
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

    async def send_raw(self, recipients: list[str], message: str, sender: str) -> dict: ...


def intouch_payload(recipients: list[str], message: str, sender: str) -> dict:
    """Same fields as the script that lands in the inbox (tested 22 Nov 2026): unicode type sent three ways,
    concatenation on, a delivery-report URL. Without the unicode flags InTouch falls back to GSM-7 and drops
    characters it cannot map; long texts must be concatenated or later parts arrive as separate SMS or not at all."""
    unicode = settings.INTOUCH_SMS_ALWAYS_UNICODE or not is_gsm7(message)
    payload = {
        "recipients": ",".join(recipients),
        "message": message,
        "sender": sender,
        "dlrurl": settings.INTOUCH_SMS_DLR_URL,
        "concat": "1",
    }
    if unicode:
        payload.update({"type": "unicode", "msg_type": "unicode", "is_unicode": "1"})
    return payload


class IntouchProvider:
    name = "intouch"

    def __init__(self, transport: httpx.AsyncBaseTransport | None = None):
        self._transport = transport

    CHUNK = 500          # recipients per InTouch request (a big campaign = a few parallel requests)
    PARALLEL = 4

    async def send_raw(self, recipients: list[str], message: str, sender: str) -> dict:
        """GUIDE-029: credentials only from api/.env exactly as written (intouch_guard); after one refusal nothing
        else is sent with that password. Big lists: the first chunk alone (proves the login), the rest in parallel."""
        try:
            user, pw = intouch_guard.credentials()
        except intouch_guard.Refused as e:
            log.warning("sms.intouch.not_sent", reason=e.reason)
            return {"success": False, "error": e.reason, "_http_status": 0, "_refused": True}
        payload = intouch_payload(recipients, message, sender)
        chunks = [recipients[i:i + self.CHUNK] for i in range(0, len(recipients), self.CHUNK)] or [[]]
        limits = httpx.Limits(max_connections=self.PARALLEL, max_keepalive_connections=self.PARALLEL)
        async with httpx.AsyncClient(timeout=settings.INTOUCH_SMS_TIMEOUT_SECONDS, transport=self._transport,
                                     limits=limits) as client:
            first = await self._post(client, user, pw, {**payload, "recipients": ",".join(chunks[0])})
            if len(chunks) == 1 or first.get("success") is not True:
                return first
            sem = asyncio.Semaphore(self.PARALLEL)

            async def one(chunk):
                async with sem:
                    try:
                        intouch_guard.credentials()          # stop at once if a parallel request was refused
                    except intouch_guard.Refused as e:
                        return {"success": False, "error": e.reason}
                    return await self._post(client, user, pw, {**payload, "recipients": ",".join(chunk)})
            rest = await asyncio.gather(*(one(c) for c in chunks[1:]))
        merged = {**first, "details": list(first.get("details") or [])}
        for r in rest:
            merged["details"] += list(r.get("details") or [])
            if r.get("success") is not True:
                merged["success"] = False
                merged["error"] = r.get("error") or r.get("response_message") or "part of the list was not sent"
        return merged

    async def _post(self, client: httpx.AsyncClient, user: str, pw: str, payload: dict) -> dict:
        try:
            r = await client.post(settings.INTOUCH_SMS_API_URL, data=payload, auth=(user, pw),
                                  headers={"Accept-Charset": "UTF-8"})
        except httpx.HTTPError as e:
            log.error("sms.intouch.http_error", error=str(e))
            return {"success": False, "error": f"HTTP error: {type(e).__name__}"}
        if intouch_guard.is_auth_refusal(r.status_code, r.text):
            intouch_guard.record_refusal(user, pw, r.status_code, r.text)
        try:
            data = r.json()
        except ValueError:
            log.error("sms.intouch.non_json", status=r.status_code, body=r.text[:300])
            return {"success": False, "error": f"Non-JSON response (status {r.status_code})", "_http_status": r.status_code}
        if not isinstance(data, dict):
            data = {"success": False, "error": "Unexpected response shape", "response": data}
        data["_http_status"] = r.status_code
        return data


class LogProvider:
    name = "log"

    async def send_raw(self, recipients: list[str], message: str, sender: str) -> dict:
        log.warning("sms.log_provider.NOT_SENT", sender=sender, recipients=len(recipients), segments=sms_segments(message),
                    hint="SMS_PROVIDER=log in api/.env: nothing leaves this machine. Set SMS_PROVIDER=intouch to send.")
        return {"success": True, "response_message": "logged, not sent (SMS_PROVIDER=log)",
                "details": [{"receipient": r, "messageid": "LOG-NOT-SENT", "status": "LOG"} for r in recipients]}


class DisabledProvider:
    name = "disabled"

    async def send_raw(self, recipients: list[str], message: str, sender: str) -> dict:
        return {"success": False, "error": "SMS sending is disabled (SMS_PROVIDER=disabled)"}


_override: SmsProvider | None = None


def get_sms_provider() -> SmsProvider:
    if _override is not None:
        return _override
    return {"intouch": IntouchProvider, "log": LogProvider, "disabled": DisabledProvider}[settings.SMS_PROVIDER]()


def set_sms_provider(provider: SmsProvider | None) -> None:
    global _override
    _override = provider


def recipient_details(raw: dict) -> dict[str, dict]:
    """InTouch answers {"details": [{"receipient": "+2507…", "messageid": 145547736, "status": "Q", …}]}.
    Returns {"07xxxxxxxx": {"message_id": "145547736", "status": "Q", "credits": 1}} keyed by local number."""
    from app.modules.notify.phone import normalize_to_local
    out: dict[str, dict] = {}
    for d in raw.get("details") or []:
        if not isinstance(d, dict):
            continue
        local = normalize_to_local(d.get("receipient") or d.get("recipient"))
        if local:
            mid = d.get("messageid")
            out[local] = {"message_id": str(mid) if mid not in (None, "") else None,
                          "status": d.get("status"), "credits": d.get("credits")}
    return out


def _message_id(raw: dict) -> str | None:
    details = list(recipient_details(raw).values())
    if details and details[0].get("message_id"):
        return details[0]["message_id"]
    v = raw.get("messageid") or raw.get("id") or raw.get("response_code")
    return str(v) if v not in (None, "") else None


def _error(raw: dict) -> str:
    return str(raw.get("response_message") or raw.get("error") or raw.get("message") or raw)[:300]


async def send_sms_raw(phones: list[str], message: str, *, sender: str | None = None) -> dict:
    valid, invalid = normalize_many(phones)
    if not valid:
        return {"success": False, "error": "No valid recipients after normalization", "invalid": invalid,
                "_normalized_recipients": [], "_invalid_input": invalid}
    text = prepare_message(message)
    if not text:
        return {"success": False, "error": "The message is empty", "_normalized_recipients": [], "_invalid_input": invalid}
    provider = get_sms_provider()
    raw = await provider.send_raw(valid, text, sender or settings.INTOUCH_SMS_SENDER or "PSF")
    raw["_provider"] = provider.name
    raw["_normalized_recipients"] = valid
    raw["_invalid_input"] = invalid
    return raw


async def send_sms(phones: str | list[str], message: str, *, sender: str | None = None) -> SmsResult:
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
