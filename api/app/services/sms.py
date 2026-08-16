"""
InTouch SMS Rwanda integration.

The InTouch API expects phone numbers in LOCAL format (0788XXXXXXXX, 10 digits)
and accepts comma-separated recipients in a single POST. This file mirrors the
known-working pattern.
"""

import re
import logging
import asyncio
from typing import Iterable

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)


# --------------------------------------------------------------------
# Phone normalization
# --------------------------------------------------------------------


def normalize_to_local(raw: str | None) -> str | None:
    """
    Convert any Rwandan phone format to local '0788XXXXXX' (10 digits).

    Accepts:    0788123456, +250788123456, 250788123456, 00250788123456, 788123456
    Returns:    "0788123456"  (10-digit local format with leading 0)
                or None if input cannot be normalized to a valid Rwandan mobile.

    Rwandan mobile prefixes: 72, 73, 78, 79  (after the leading 0).
    """
    if not raw:
        return None
    digits = re.sub(r"\D", "", str(raw).strip())
    if not digits:
        return None

    # Strip international prefixes
    if digits.startswith("00250"):
        digits = digits[5:]
    elif digits.startswith("250") and len(digits) >= 12:
        digits = digits[3:]

    # Add leading 0 if missing (9 digits → 10 digits)
    if len(digits) == 9 and digits[0] == "7":
        digits = "0" + digits

    # Final shape: must be 10 digits starting with 0, then valid mobile prefix
    if len(digits) != 10 or not digits.startswith("0"):
        return None
    if not re.match(r"^0?7[2389]\d{7}$", digits):
        return None
    return digits


def normalize_many(raws: Iterable[str]) -> tuple[list[str], list[str]]:
    """Return (valid_local_phones, invalid_input_strings) preserving order, dedup'd."""
    seen: set[str] = set()
    valid: list[str] = []
    invalid: list[str] = []
    for raw in raws:
        if not raw:
            continue
        normalized = normalize_to_local(raw)
        if normalized is None:
            invalid.append(str(raw))
        elif normalized not in seen:
            seen.add(normalized)
            valid.append(normalized)
    return valid, invalid


# --------------------------------------------------------------------
# InTouch sender — batch version (one POST for many recipients)
# --------------------------------------------------------------------


async def send_sms_intouch_batch(
    phone_numbers: list[str],
    message: str,
    *,
    sender: str | None = None,
    sms_type: str = "unicode",
    concat: str = "1",
) -> dict:
    """
    Send a single SMS message to many recipients via ONE InTouch POST.

    `phone_numbers` may be in any format; this function normalizes them all
    to local format before sending.

    Returns the raw decoded JSON from InTouch on success, or a synthetic
    {"success": False, "error": "..."} dict on transport / parse failure.

    Reference payload (from the working production script):
        recipients = '0788111111,0788222222,...'
        message    = 'Banyamuryango b'ikirenga ba PSF...'
        sender     = 'PSF'
        dlrurl     = 'http://www.dlrurl.rw/deliversms/'
        type       = 'unicode'
        concat     = '1'
    """
    if not (settings.INTOUCH_SMS_USERNAME and settings.INTOUCH_SMS_PASSWORD):
        logger.error("InTouch credentials not configured")
        return {"success": False, "error": "InTouch credentials not configured"}

    valid, invalid = normalize_many(phone_numbers)
    if not valid:
        return {
            "success": False,
            "error": "No valid recipients after normalization",
            "invalid": invalid,
        }

    payload = {
        "recipients": ",".join(valid),
        "message": message,
        "sender": sender or settings.INTOUCH_SMS_SENDER or "PSF",
        "dlrurl": settings.INTOUCH_SMS_DLR_URL,
        "type": sms_type,
        "concat": concat,
    }
    headers = {"Accept-Charset": "UTF-8"}

    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                settings.INTOUCH_SMS_API_URL,
                data=payload,
                auth=(settings.INTOUCH_SMS_USERNAME, settings.INTOUCH_SMS_PASSWORD),
                headers=headers,
            )
    except httpx.HTTPError as e:
        logger.exception("InTouch HTTP error: %s", e)
        return {"success": False, "error": f"HTTP error: {e}", "invalid": invalid}

    try:
        data = response.json()
    except ValueError:
        text = response.text[:500] if response.text else "<empty>"
        logger.error(
            "InTouch returned non-JSON (status=%s): %s", response.status_code, text
        )
        return {
            "success": False,
            "error": f"Non-JSON response (status {response.status_code}): {text}",
            "invalid": invalid,
        }

    # Attach our normalization output so caller can per-recipient track
    data["_normalized_recipients"] = valid
    data["_invalid_input"] = invalid
    data["_http_status"] = response.status_code
    return data


# --------------------------------------------------------------------
# Backward-compat single-recipient wrapper (used by OTP)
# --------------------------------------------------------------------


async def send_sms_intouch(phone_number: str, message: str) -> dict:
    """
    Send to ONE recipient. Returns:
        {"ok": True,  "message_id": "<intouch-id>"}      on success
        {"ok": False, "error": "..."}                    on failure
    """
    result = await send_sms_intouch_batch([phone_number], message)
    if result.get("success") is True:
        return {
            "ok": True,
            "message_id": str(
                result.get("response_code")
                or result.get("messageid")
                or result.get("id")
                or ""
            ),
        }
    return {
        "ok": False,
        "message_id": None,
        "error": (
            result.get("response_message")
            or result.get("error")
            or result.get("message")
            or str(result)[:300]
        ),
    }
