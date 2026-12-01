"""Break-glass: get the owner's account back when it was banned, locked, deactivated or lost its super admin role.

This replaces the "hard-coded account that can never be banned" asked for in GUIDE-021. A hard-coded super account
is a backdoor: anyone who learns its password, or steals a token for it, can never be locked out again, and the
audit log can't stop it. This script gives the same recovery without that risk, because it only runs on the server
itself (shell access as psfuser is already the highest trust there is), and every use is written to the audit log.

Run on the server, from the api folder, as psfuser:
  .venv/bin/python scripts/break_glass.py gadi@psf.org.rw            # reactivate, unlock, super admin, new password
  .venv/bin/python scripts/break_glass.py gadi@psf.org.rw --status   # only show the account's state

It asks for a new password twice (never shown). The person must still use it with their normal sign-in (and OTP if
their role requires one). All their sessions are ended, so a stolen token stops working.
"""

import asyncio
import getpass
import socket
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.core.config import settings  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.db.engines import AccountsSession  # noqa: E402
from app.models import Account  # noqa: E402
from app.services.audit import write_audit  # noqa: E402
from sqlalchemy import func, select, text  # noqa: E402


async def run(email: str, status_only: bool) -> int:
    async with AccountsSession() as db:
        acc = (await db.execute(select(Account).where(func.lower(Account.email) == email.lower()))).scalar_one_or_none()
        if acc is None:
            print(f"No account with e-mail {email}")
            return 1
        print(f"{acc.full_name} <{acc.email}>  role {acc.role_code}  status {acc.status}  "
              f"locked until {acc.locked_until or '-'}  failed logins {acc.failed_login_count}")
        if status_only:
            return 0
        pw = getpass.getpass("New password: ")
        if len(pw) < settings.PASSWORD_MIN_LENGTH:
            print(f"At least {settings.PASSWORD_MIN_LENGTH} characters")
            return 1
        if pw != getpass.getpass("Repeat it: "):
            print("The two passwords differ")
            return 1
        before = {"role_code": acc.role_code, "status": acc.status}
        acc.password_hash = hash_password(pw)
        acc.must_change_password = False
        acc.failed_login_count = 0
        acc.locked_until = None
        acc.status = "active"
        acc.role_code = "R01"
        await db.execute(text("UPDATE sessions SET revoked_at = now() WHERE user_id = :u AND revoked_at IS NULL"),
                         {"u": acc.user_id})
        await db.commit()
        uid = acc.user_id
    await write_audit(user_id=uid, action_type="break_glass_recovery", entity_type="account", entity_id=str(uid),
                      before_state=before, after_state={"role_code": "R01", "status": "active"},
                      extra_metadata={"host": socket.gethostname(), "via": "scripts/break_glass.py"})
    print("Done: active, unlocked, super admin, new password set, old sessions ended. Logged as break_glass_recovery.")
    return 0


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(2)
    sys.exit(asyncio.run(run(args[0], "--status" in sys.argv)))


if __name__ == "__main__":
    main()
