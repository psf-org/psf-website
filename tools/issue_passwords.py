"""(Replaced by tools/send_setup_links.py, which sends a one-time link instead of a password. Kept for offline use.)

First passwords for imported staff (GUIDE-021: "what password do imported users log in with?").

Imported accounts have NO usable password on purpose (no shared default that anyone could guess). This gives each
person who has never signed in a temporary password that works once: at the first sign-in they must choose their own.

  api/.venv/bin/python tools/issue_passwords.py                       # list who has never signed in (changes nothing)
  api/.venv/bin/python tools/issue_passwords.py --email a@psf.org.rw  # only that person (repeat --email for more)
  api/.venv/bin/python tools/issue_passwords.py --apply               # set temporary passwords, write the private list
  api/.venv/bin/python tools/issue_passwords.py --apply --sms         # same, and text each person their password

The list goes to ~/psf-private/first-passwords-<date>.csv (only you can read it). Hand each password to its owner
(SMS, or in person), then delete the file:  shred -u ~/psf-private/first-passwords-*.csv
Super admin accounts and anyone who has already signed in are never touched. One person later? Dashboard → Staff →
the person → Reset password (shows a temporary password once), or this tool with --email.
"""

import argparse
import asyncio
import csv
import os
import secrets
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
os.chdir(Path(__file__).resolve().parents[1] / "api")

from app.core.security import hash_password
from app.db.engines import AccountsSession
from app.models import Account
from sqlalchemy import func, select

ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"  # no 0/O, 1/l/I


def temp_password() -> str:
    """14 characters, e.g. Psf-K7mq-Xr4t-9w: easy to read out, ~70 bits of randomness."""
    parts = ["".join(secrets.choice(ALPHABET) for _ in range(n)) for n in (4, 4, 2)]
    return "Psf-" + "-".join(parts)


async def run(emails: list[str], apply: bool, sms: bool) -> int:
    async with AccountsSession() as db:
        q = select(Account).where(Account.status == "active", Account.role_code != "R01", Account.last_login_at.is_(None))
        if emails:
            q = select(Account).where(func.lower(Account.email).in_([e.lower() for e in emails]), Account.role_code != "R01")
        people = list((await db.execute(q.order_by(Account.lastname, Account.firstname))).scalars().all())
        if not people:
            print("Nobody to do: everyone listed has already signed in (or the e-mail is not found / is a super admin).")
            return 0
        print(f"{len(people)} account(s):")
        for a in people:
            print(f"  {a.full_name:<34} {a.email or '-':<36} {a.telephone or '-'}")
        if not apply:
            print("\nDRY RUN: nothing changed. Add --apply to give them temporary passwords.")
            return 0

        rows = []
        for a in people:
            pw = temp_password()
            a.password_hash = hash_password(pw)
            a.must_change_password = True
            a.failed_login_count = 0
            a.locked_until = None
            rows.append((a.full_name, a.email, a.telephone, pw))
        await db.commit()

    out_dir = Path.home() / "psf-private"
    out_dir.mkdir(mode=0o700, exist_ok=True)
    out_dir.chmod(0o700)
    out = out_dir / f"first-passwords-{datetime.now():%Y%m%d-%H%M}.csv"
    fd = os.open(out, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["name", "email", "phone", "temporary_password", "sms"])
        sent = 0
        for name, email, phone, pw in rows:
            status = ""
            if sms and phone:
                from app.core.config import settings
                from app.modules.notify import send_sms
                url = settings.ACCOUNTS_SITE_URL.rstrip("/")
                r = await send_sms(phone, f"PSF staff account: sign in at {url} with {email} and the temporary "
                                          f"password {pw} . You will choose your own password right away.")
                if settings.SMS_PROVIDER != "intouch":
                    status = f"not sent (SMS_PROVIDER={settings.SMS_PROVIDER})"
                else:
                    status = "sent" if r.ok else f"failed: {r.error}"
                    sent += r.ok
            w.writerow([name, email, phone, pw, status])
    print(f"\n{len(rows)} temporary password(s) set. Private list: {out}")
    if sms:
        from app.core.config import settings as cfg
        if cfg.SMS_PROVIDER != "intouch":
            print(f"No SMS left this machine: SMS_PROVIDER={cfg.SMS_PROVIDER} in api/.env (messages only went to the log).")
        else:
            print(f"SMS sent to {sent} of {len(rows)} (see the 'sms' column).")
    print(f"Give each person their password, then:  shred -u {out}")
    return 0


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--email", action="append", default=[], help="only this person (repeat for several)")
    p.add_argument("--apply", action="store_true", help="set the temporary passwords")
    p.add_argument("--sms", action="store_true", help="also text each person their password (with --apply)")
    a = p.parse_args()
    sys.exit(asyncio.run(run(a.email, a.apply, a.sms)))


if __name__ == "__main__":
    main()
