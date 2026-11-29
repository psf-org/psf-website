#!/usr/bin/env python3
"""Landing-page inquiry receiver (stdlib only).

serve   : listen on 127.0.0.1:8090, accept POST /landing-api/inquiry, append JSON lines
export  : print stored inquiries as CSV (for staff / later import into inbox_messages)
"""
import argparse
import csv
import fcntl
import json
import os
import re
import sys
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock

DATA_DIR = Path(os.environ.get("PSF_INQUIRY_DIR", "/var/lib/psf-landing"))
STORE = DATA_DIR / "inquiries.jsonl"
MAX_BODY = 16 * 1024
RATE_MAX, RATE_WINDOW = 5, 600
TOPICS = {"membership", "eac_trade_fair", "rubavu_beach_expo", "exhibitions", "recommendation",
          "advocacy", "trainings", "medical_scheme", "other"}
EMAIL_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[a-z]{2,24}$", re.I)
PHONE_RE = re.compile(r"^\+?[0-9 ()-]{9,20}$")
FIELDS = ["id", "received_at", "topic", "name", "organization", "email", "phone", "message", "page", "ip", "user_agent"]

_hits: dict[str, deque] = defaultdict(deque)
_hits_lock = Lock()


class Invalid(ValueError):
    pass


def _rate_ok(ip: str) -> bool:
    now = time.monotonic()
    with _hits_lock:
        q = _hits[ip]
        while q and now - q[0] > RATE_WINDOW:
            q.popleft()
        if len(q) >= RATE_MAX:
            return False
        q.append(now)
        return True


def _text(d: dict, key: str, lo: int, hi: int, required: bool) -> str:
    v = d.get(key)
    v = v.strip() if isinstance(v, str) else ""
    if key != "message":
        v = " ".join(v.split())
    if required and len(v) < lo:
        raise Invalid({"name": "Enter your full name.", "message": "Write a question of at least 10 characters."}.get(key, f"{key} is required."))
    if len(v) > hi:
        raise Invalid(f"{key} is too long.")
    return v


def validate(d: dict) -> dict:
    if not isinstance(d, dict):
        raise Invalid("Send the form as JSON.")
    rec = {
        "name": _text(d, "name", 2, 120, True),
        "organization": _text(d, "organization", 0, 160, False),
        "email": _text(d, "email", 0, 160, False).lower(),
        "phone": _text(d, "phone", 0, 20, False),
        "message": _text(d, "message", 10, 3000, True),
        "topic": d.get("topic") if d.get("topic") in TOPICS else "other",
        "page": _text(d, "page", 0, 200, False),
    }
    if not rec["email"] and not rec["phone"]:
        raise Invalid("Give an email or a phone number so we can reply.")
    if rec["email"] and not EMAIL_RE.match(rec["email"]):
        raise Invalid("Check the email address.")
    if rec["phone"] and not PHONE_RE.match(rec["phone"]):
        raise Invalid("Check the phone number.")
    return rec


def store(rec: dict) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    fd = os.open(STORE, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")


class Handler(BaseHTTPRequestHandler):
    server_version = "psf-landing"
    sys_version = ""

    def _send(self, code: int, body: dict) -> None:
        raw = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def _ip(self) -> str:
        return (self.headers.get("X-Real-IP") or self.client_address[0])[:64]

    def do_GET(self) -> None:
        if self.path == "/landing-api/health":
            return self._send(200, {"status": "ok"})
        self._send(404, {"detail": "Not found"})

    def do_POST(self) -> None:
        if self.path != "/landing-api/inquiry":
            return self._send(404, {"detail": "Not found"})
        if "application/json" not in (self.headers.get("Content-Type") or ""):
            return self._send(415, {"detail": "Send the form as JSON."})
        try:
            size = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            size = -1
        if not 0 < size <= MAX_BODY:
            return self._send(413, {"detail": "The question is too long."})
        ip = self._ip()
        if not _rate_ok(ip):
            return self._send(429, {"detail": "Too many questions from this connection. Try again in 10 minutes."})
        try:
            data = json.loads(self.rfile.read(size))
            if data.get("website") or int(data.get("elapsed_ms") or 0) < 2500:
                return self._send(200, {"ok": True})
            rec = validate(data)
        except (Invalid, ValueError, TypeError) as e:
            msg = str(e) if isinstance(e, Invalid) else "The form data could not be read."
            return self._send(422, {"detail": msg})
        rec.update(id=uuid.uuid4().hex, received_at=datetime.now(timezone.utc).isoformat(timespec="seconds"),
                   ip=ip, user_agent=(self.headers.get("User-Agent") or "")[:300])
        try:
            store(rec)
        except OSError as e:
            self.log_error("store failed: %s", e)
            return self._send(503, {"detail": "The question was not saved. Email secretariat@psf.org.rw instead."})
        self._send(201, {"ok": True, "id": rec["id"]})

    def log_message(self, fmt: str, *args) -> None:
        sys.stderr.write(f"{self._ip()} {fmt % args}\n")


def export(out) -> None:
    w = csv.DictWriter(out, fieldnames=FIELDS, extrasaction="ignore")
    w.writeheader()
    if STORE.exists():
        with STORE.open(encoding="utf-8") as f:
            for line in f:
                if line.strip():
                    w.writerow(json.loads(line))


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("serve")
    s.add_argument("--host", default="127.0.0.1")
    s.add_argument("--port", type=int, default=8090)
    sub.add_parser("export")
    a = p.parse_args()
    if a.cmd == "export":
        return export(sys.stdout)
    httpd = ThreadingHTTPServer((a.host, a.port), Handler)
    httpd.daemon_threads = True
    print(f"listening on {a.host}:{a.port}, storing in {STORE}", file=sys.stderr, flush=True)
    httpd.serve_forever()


if __name__ == "__main__":
    main()
