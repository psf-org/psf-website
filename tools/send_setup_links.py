"""Send staff a one-time link to set their own password (GUIDE-022), by SMS, with a WhatsApp link as a backup.

The link opens https://accounts.psf.org.rw/setup/<code>: the person sees their name, types a new password twice,
and is signed in from then on with their e-mail and that password. No temporary password is ever written down.
The SMS also points to the staff guide (https://accounts.psf.org.rw/guide).

Run it ON THE SERVER (sudo psf app api/.venv/bin/python tools/send_setup_links.py …), where SMS_PROVIDER=intouch, and start with a sample:
  api/.venv/bin/python tools/send_setup_links.py --never-signed-in --limit 3                  # who would get one
  api/.venv/bin/python tools/send_setup_links.py --email gadi@psf.org.rw --email ruthb@psf.org.rw --apply   # 2-3 people first
  api/.venv/bin/python tools/send_setup_links.py --never-signed-in --apply                    # then everyone else
Options: --days 7 (1-14) · --no-sms (only make the list, e.g. to send by WhatsApp yourself)

A private list goes to ~/psf-private/setup-links-<date>.csv (name, phone, link, WhatsApp link, SMS status); only
you can read it. Delete it when done: shred -u ~/psf-private/setup-links-*.csv
A link works once and expires; sending a new one cancels the old one. Forgot the password later? An admin sends a
new link (this tool, or Dashboard → Staff → person → Reset password).
"""

import argparse
import asyncio
import csv
import os
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
os.chdir(Path(__file__).resolve().parents[1] / "api")

from app.core.config import settings  # noqa: E402
from app.db.engines import AccountsSession  # noqa: E402
from app.modules.setup import links  # noqa: E402


async def run(a: argparse.Namespace) -> int:
    if not a.email and not a.never_signed_in:
        print("Say who: --email someone@psf.org.rw (repeat) or --never-signed-in [--limit N]")
        return 2
    async with AccountsSession() as db:
        people = await links.accounts_by(db, emails=a.email or None, never_signed_in=a.never_signed_in and not a.email,
                                         limit=a.limit)
        if not people:
            print("Nobody found (active accounts only; with --never-signed-in, super admins and people who signed in are skipped).")
            return 0
        print(f"{len(people)} person(s):")
        for p in people:
            print(f"  {p.full_name:<34} {p.email or '-':<34} {p.telephone or '-'}")
        if not a.apply:
            print(f"\nDRY RUN: nothing sent. Add --apply. Links will open {settings.ACCOUNTS_SITE_URL}/setup/… "
                  f"and SMS go out through: {settings.SMS_PROVIDER}.")
            if "localhost" in settings.ACCOUNTS_SITE_URL:
                print("WARNING: ACCOUNTS_SITE_URL is a localhost address: links would only work on this machine. Run on the server.")
            return 0
        if "localhost" in settings.ACCOUNTS_SITE_URL and not a.force:
            print("Stopped: ACCOUNTS_SITE_URL is localhost, so the links would not open on a phone. Run this on the server "
                  "(or add --force for a local test).")
            return 1
        rows = []
        for p in people:
            it = await links.issue(db, p, days=a.days, channel="manual" if a.no_sms else "sms", actor_id=None)
            if not a.no_sms:
                it.sms = await links.send(it, p.firstname or p.full_name, a.days)
            rows.append(it)
            print(f"  {it.name:<34} {it.sms}")

    out_dir = Path.home() / "psf-private"
    out_dir.mkdir(mode=0o700, exist_ok=True)
    out_dir.chmod(0o700)
    out = out_dir / f"setup-links-{datetime.now():%Y%m%d-%H%M}.csv"
    fd = os.open(out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["name", "email", "phone", "link", "whatsapp_link", "expires", "sms"])
        for it in rows:
            w.writerow([it.name, it.email, it.phone, it.url, it.whatsapp_url or "", it.expires_at.strftime("%Y-%m-%d %H:%M UTC"), it.sms])
    sent = sum(1 for it in rows if it.sms == "sent")
    print(f"\n{len(rows)} link(s) made, {sent} SMS sent. Private list (with WhatsApp links): {out}")
    if settings.SMS_PROVIDER != "intouch" and not a.no_sms:
        print(f"No SMS left this machine (SMS_PROVIDER={settings.SMS_PROVIDER}).")
    print(f"When everyone is in:  shred -u {out}")
    return 0


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--email", action="append", default=[])
    p.add_argument("--never-signed-in", action="store_true")
    p.add_argument("--limit", type=int)
    p.add_argument("--days", type=int, default=7, choices=range(1, 15), metavar="1-14")
    p.add_argument("--no-sms", action="store_true")
    p.add_argument("--apply", action="store_true")
    p.add_argument("--force", action="store_true", help=argparse.SUPPRESS)
    sys.exit(asyncio.run(run(p.parse_args())))


if __name__ == "__main__":
    main()
