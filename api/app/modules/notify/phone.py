import re
from collections.abc import Iterable

_MOBILE = re.compile(r"^07[2389]\d{7}$")


def normalize_to_local(raw: str | None) -> str | None:
    if not raw:
        return None
    digits = re.sub(r"\D", "", str(raw))
    if digits.startswith("00250"):
        digits = digits[5:]
    elif digits.startswith("250") and len(digits) >= 12:
        digits = digits[3:]
    if len(digits) == 9 and digits[0] == "7":
        digits = "0" + digits
    return digits if _MOBILE.match(digits) else None


def to_international(raw: str | None) -> str | None:
    local = normalize_to_local(raw)
    return f"+250{local[1:]}" if local else None


def normalize_many(raws: Iterable[str | None]) -> tuple[list[str], list[str]]:
    seen: set[str] = set()
    valid: list[str] = []
    invalid: list[str] = []
    for raw in raws:
        if not raw:
            continue
        local = normalize_to_local(raw)
        if local is None:
            invalid.append(str(raw))
        elif local not in seen:
            seen.add(local)
            valid.append(local)
    return valid, invalid
