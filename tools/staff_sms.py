"""Send a personal SMS to every active staff member (GUIDE-026). Nothing is added to the website: run it when needed.

    cd api && .venv/bin/python ../tools/staff_sms.py                       # PREVIEW: who gets what, parts, cost
    cd api && .venv/bin/python ../tools/staff_sms.py --to 0784557411 --live --send   # one real test SMS to you
    cd api && .venv/bin/python ../tools/staff_sms.py --send                 # everyone (asks you to type SEND)
    cd api && .venv/bin/python ../tools/staff_sms.py --file ../tools/sms/staff-02-stories-photos.txt     # message 2

Message 1 (default) is the go-live welcome. Write other messages in a text file (see tools/sms/); these words are
replaced for each person:
    {greet}   Good morning / Good afternoon / Good evening (Kigali time when sent)
    {name}    "Mr. Jean UWASE" / "Ms. Alice MUKAMANA" (from the gender in HR; "Jean UWASE" when not set)
    {first}   first name only          {time}  e.g. 18:42          {date}  e.g. 4 Dec 2026
Options:
    --text "…"      a one-off message typed on the command line (same {greet} {name} {first} words), instead of a file
    --send          really send (default: preview only)
    --live          on the laptop: send through InTouch even though api/.env says SMS_PROVIDER=log
    --to 07xxxxxxxx only this number (uses the matching staff name, or yours from --as)
    --as "Gad IRADUFASHA" --gender male   name used with --to when the number is not a staff member
    --department D03   only one department        --limit 5   first N people only
A log of every message (number, name, result, InTouch id) is written to ~/psf-private/sms-logs/.
On the server: cd /opt/apps/psf-site/api && sudo psf app python ../tools/staff_sms.py ...
"""
from __future__ import annotations

import argparse
import asyncio
import csv
import datetime as dt
import os
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
os.environ.setdefault("PSF_ENV_FILE", str(Path(__file__).resolve().parents[1] / "api" / ".env"))  # works from any folder

from sqlalchemy import text  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.db.engines import AccountsSession  # noqa: E402
from app.modules.notify.phone import normalize_many  # noqa: E402
from app.modules.notify.sms import prepare_message, send_sms_raw, sms_segments  # noqa: E402

KIGALI = ZoneInfo("Africa/Kigali")
DEFAULT = ("{greet} {name}, welcome, more is on the way! Final check: the PSF app loads smoothly (no bugs spotted yet). "
           "Tested at {time} by Gad.")
SKIP_PREFIX = ("pytest", "demo.", "shot.", "test.")
COST_PER_PART = 6.5  # RWF, from the InTouch answer of 2 Dec 2026


def greet(now: dt.datetime) -> str:
    return "Good morning" if now.hour < 12 else "Good afternoon" if now.hour < 17 else "Good evening"


def title_name(first: str, last: str, gender: str | None) -> str:
    n = f"{(first or '').strip()} {(last or '').strip()}".strip()
    return {"male": f"Mr. {n}", "female": f"Ms. {n}"}.get((gender or "").lower(), n)


async def staff(department: str | None) -> list[dict]:
    q = ("SELECT username, firstname, lastname, gender, telephone, department_code FROM accounts "
         "WHERE status = 'active' AND coalesce(telephone, '') <> '' "
         + ("AND department_code = :d " if department else "") + "ORDER BY firstname, lastname")
    async with AccountsSession() as s:
        rows = (await s.execute(text(q), {"d": department})).mappings().all()
    return [dict(r) for r in rows if not str(r["username"] or "").lower().startswith(SKIP_PREFIX)]


async def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--file"); ap.add_argument("--text")
    ap.add_argument("--send", action="store_true"); ap.add_argument("--live", action="store_true")  # noqa: E702
    ap.add_argument("--to"); ap.add_argument("--as", dest="as_name"); ap.add_argument("--gender", default="")  # noqa: E702
    ap.add_argument("--department"); ap.add_argument("--limit", type=int)  # noqa: E702
    a = ap.parse_args()
    if a.live:
        settings.SMS_PROVIDER = "intouch"
    if a.file and a.text:
        sys.exit("Use --file or --text, not both.")
    template = a.text.strip() if a.text else Path(a.file).read_text(encoding="utf-8").strip() if a.file else DEFAULT
    template = "\n".join(line for line in template.splitlines() if not line.lstrip().startswith("#")).strip()
    people = await staff(a.department)
    if a.to:
        valid, _ = normalize_many([a.to])
        if not valid:
            print(f"{a.to}: not a Rwandan mobile number"); return 1  # noqa: E702
        match = [p for p in people if normalize_many([p["telephone"]])[0] == valid]
        if match:
            people = match[:1]
        else:
            first, _, last = (a.as_name or "Gad IRADUFASHA").partition(" ")
            people = [{"username": "-", "firstname": first, "lastname": last, "gender": a.gender, "telephone": valid[0]}]
    if a.limit:
        people = people[: a.limit]

    now = dt.datetime.now(KIGALI)
    msgs, bad = [], []
    for p in people:
        valid, _ = normalize_many([p["telephone"]])
        if not valid:
            bad.append(p); continue  # noqa: E702
        body = prepare_message(template.format(greet=greet(now), name=title_name(p["firstname"], p["lastname"], p["gender"]),
                                               first=(p["firstname"] or "").strip(), time=now.strftime("%H:%M"),
                                               date=now.strftime("%-d %b %Y")))
        msgs.append((p, valid[0], body))
    parts = sum(sms_segments(m) for _, _, m in msgs)
    print(f"provider : {settings.SMS_PROVIDER}   sender: {settings.INTOUCH_SMS_SENDER}")
    print(f"people   : {len(msgs)} with a valid number" + (f", {len(bad)} skipped (bad number: "
          + ", ".join(f"{b['firstname']} {b['lastname']}" for b in bad[:8]) + ")" if bad else ""))
    no_gender = [p for p, _, _ in msgs if (p["gender"] or "unspecified") == "unspecified"]
    if no_gender:
        print(f"no gender: {len(no_gender)} people get their name without Mr./Ms. (set it in HR to change that)")
    print(f"SMS parts: {parts} in total (about {parts * COST_PER_PART:,.0f} RWF)\n")
    for p, num, m in msgs[:5]:
        print(f"--- {num}  ({sms_segments(m)} part{'s' if sms_segments(m) > 1 else ''})\n{m}\n")
    if len(msgs) > 5:
        print(f"... and {len(msgs) - 5} more\n")
    if not a.send:
        print("PREVIEW only. Add --send to send (try first: --to <your number> --live --send).")
        return 0
    if settings.SMS_PROVIDER != "intouch":
        print("SMS_PROVIDER is not 'intouch': nothing would leave this machine. Add --live (laptop) or check api/.env.")
        return 1
    if len(msgs) > 1 and input(f"Type SEND to send {len(msgs)} SMS now: ").strip() != "SEND":
        print("Stopped. Nothing sent."); return 1  # noqa: E702

    logdir = Path(os.path.expanduser("~/psf-private/sms-logs")); logdir.mkdir(parents=True, exist_ok=True)  # noqa: E702
    os.chmod(logdir, 0o700)
    log = logdir / f"{now:%Y%m%d-%H%M}-{Path(a.file).stem if a.file else 'custom-text' if a.text else 'staff-01-welcome'}.csv"
    ok = 0
    with log.open("w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh); w.writerow(["number", "name", "result", "status", "messageid", "parts"])  # noqa: E702
        for i, (p, num, m) in enumerate(msgs, 1):
            raw = await send_sms_raw([num], m)
            det = (raw.get("details") or [{}])[0] if isinstance(raw.get("details"), list) else {}
            good = raw.get("success") is True
            ok += good
            w.writerow([num, f"{p['firstname']} {p['lastname']}", "sent" if good else "FAILED", det.get("status", ""),
                        det.get("messageid", ""), sms_segments(m)])
            print(f"{i:>3}/{len(msgs)} {num} {p['firstname']} {p['lastname']}: {'sent' if good else 'FAILED ' + str(raw.get('error') or raw)[:80]}")
            await asyncio.sleep(0.4)
    os.chmod(log, 0o600)
    print(f"\n{ok} of {len(msgs)} accepted by InTouch. Log: {log}")
    return 0 if ok == len(msgs) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
