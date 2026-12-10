"""GUIDE-029: InTouch blocks the PSF account after a few logins with a wrong password. Rules, enforced before EVERY
call to InTouch (website, campaigns, OTP, tests, psf-watch alerts):

1. ONE password, from ONE place: the INTOUCH_SMS_USERNAME / INTOUCH_SMS_PASSWORD lines of api/.env, exactly as written
   there. If the same name is also set anywhere else (an environment variable), written twice in the file, or read
   differently by the app (quotes, a "#", spaces), nothing is sent and the reason is shown.
2. NEVER a second wrong attempt: after one refusal from InTouch (HTTP 401, "blocked", "invalid username/password"),
   sending stops for that username/password, in every process (the flag is a file), until:
     - the password in api/.env is changed (then the API restarts and tries ONCE), or
     - someone resumes it after InTouch confirmed the account is unblocked: Dashboard → SMS → Resume, or
       `sudo psf sms resume`. Nothing retries on its own, ever.
No password is ever written to a log, the flag file or an error message (only a short fingerprint).
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import time
from pathlib import Path

from app.core.config import settings
from app.core.logging import log

API_DIR = Path(__file__).resolve().parents[3]
KEYS = ("INTOUCH_SMS_USERNAME", "INTOUCH_SMS_PASSWORD")
_AUTH_WORDS = re.compile(r"block|invalid (username|password|credential)|unauthori[sz]ed|authentication|"
                         r"wrong (username|password)|incorrect (username|password)", re.I)
_cache: dict = {"key": None, "values": None}


def env_file() -> Path:
    p = Path(os.getenv("PSF_ENV_FILE", ".env"))
    return p if p.is_absolute() else API_DIR / p


STATE_NAME = ".psf-sms-paused.json"


def state_file() -> Path:
    """One flag for every process: the API workers, tools/sms_test.py and psf-watch (server: /var/lib/psfapp)."""
    for base in (os.getenv("PSF_SMS_STATE_DIR"), "/var/lib/psfapp", os.getenv("HOME"), str(API_DIR)):
        if base and os.path.isdir(base) and os.access(base, os.W_OK):
            return Path(base) / STATE_NAME
    return API_DIR / STATE_NAME


def fingerprint(user: str, pw: str) -> str:
    return hashlib.sha256(f"{user}\0{pw}".encode()).hexdigest()[:12]


def _parse(path: Path) -> dict[str, list[str]]:
    """Every value of the two keys, raw: only one pair of matching outer quotes is removed. No other processing."""
    found: dict[str, list[str]] = {k: [] for k in KEYS}
    try:
        st = path.stat()
        key = (str(path), st.st_mtime_ns, st.st_size)
        if _cache["key"] == key:
            return _cache["values"]
        text = path.read_text(encoding="utf-8")
    except OSError:
        return found
    for line in text.splitlines():
        if "=" not in line or line.lstrip().startswith("#"):
            continue
        k, v = line.split("=", 1)
        k = k.strip().removeprefix("export ").strip()
        if k in found:
            v = v.rstrip("\r")
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            found[k].append(v)
    _cache.update(key=key, values=found)
    return found


class Refused(Exception):
    """Sending is not allowed; .reason is safe to show (no secret)."""

    def __init__(self, reason: str):
        super().__init__(reason)
        self.reason = reason


def credentials() -> tuple[str, str]:
    """(username, password) exactly as in api/.env, or Refused with the reason. Never returns anything else."""
    if settings.APP_ENV == "test" and not os.getenv("PSF_SMS_STRICT"):
        user, pw = settings.INTOUCH_SMS_USERNAME or "", settings.INTOUCH_SMS_PASSWORD or ""
        if not (user and pw):
            raise Refused("InTouch credentials not configured")
        _check_pause(user, pw)
        return user, pw
    path = env_file()
    vals = _parse(path)
    for k in KEYS:
        if len(vals[k]) == 0 or not vals[k][-1]:
            raise Refused(f"{k} is missing in {path.name}: nothing sent.")
        if len(vals[k]) > 1:
            raise Refused(f"{k} is written {len(vals[k])} times in {path.name}: keep one line. Nothing sent.")
        v = vals[k][0]
        if v != v.strip():
            raise Refused(f"{k} in {path.name} starts or ends with a space: remove it. Nothing sent.")
        outside = os.environ.get(k)
        if outside is not None and outside != v:
            raise Refused(f"{k} is also set outside {path.name} (environment) with another value: remove it. "
                          f"Nothing sent.")
        loaded = getattr(settings, k) or ""
        if loaded != v:
            raise Refused(f"{k}: the app reads it differently from what is written in {path.name} "
                          f"(quotes, # or a $ in the value?). Write it plain: {k}=value, then restart. Nothing sent.")
    user, pw = vals["INTOUCH_SMS_USERNAME"][0], vals["INTOUCH_SMS_PASSWORD"][0]
    _check_pause(user, pw)
    return user, pw


def paused() -> dict | None:
    try:
        return json.loads(state_file().read_text())
    except (OSError, ValueError):
        return None


def _check_pause(user: str, pw: str) -> None:
    p = paused()
    if p and p.get("fp") == fingerprint(user, pw):
        when = time.strftime("%d %b %H:%M", time.localtime(p.get("at", 0)))
        raise Refused(f"SMS paused since {when}: InTouch refused this username/password ({p.get('why', 'HTTP 401')}). "
                      f"Not retried, so the account is not blocked again. Put the right password in api/.env and "
                      f"restart the API, or after InTouch unblocks it: Dashboard → SMS → Resume (sudo psf sms resume).")


def is_auth_refusal(status: int, body: str) -> bool:
    return status in (401, 403) and (status == 401 or bool(_AUTH_WORDS.search(body or "")))


def record_refusal(user: str, pw: str, status: int, body: str) -> None:
    why = f"HTTP {status}" + (": account blocked" if re.search(r"block", body or "", re.I) else "")
    data = {"fp": fingerprint(user, pw), "at": time.time(), "why": why, "by": f"pid {os.getpid()}"}
    f = state_file()
    try:
        tmp = f.with_suffix(".tmp")
        tmp.write_text(json.dumps(data))
        os.replace(tmp, f)
    except OSError as e:
        log.error("sms.intouch.pause_not_saved", error=str(e))
    log.error("sms.intouch.auth_refused", status=status, why=why, fp=data["fp"],
              hint="SMS paused for this username/password until api/.env changes or someone resumes it")


def resume() -> bool:
    try:
        state_file().unlink()
        return True
    except FileNotFoundError:
        return False
