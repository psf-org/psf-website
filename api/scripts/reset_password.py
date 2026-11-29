"""Set a user's password from the command line (first login, lost access, local testing).

Usage (from the api folder):
  .venv/bin/python scripts/reset_password.py <email>                  # asks for the password twice
  .venv/bin/python scripts/reset_password.py <email> --force-change   # user must change it at next login

The account is also unlocked and activated. The password is never echoed or stored in shell history.
"""

import asyncio
import getpass
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from sqlalchemy import func, select  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.db.session import AsyncSessionLocal  # noqa: E402
from app.models import Account  # noqa: E402
from app.services.password import hash_password  # noqa: E402


async def reset(email: str, new_password: str, force_change: bool) -> bool:
    async with AsyncSessionLocal() as db:
        account = (await db.execute(select(Account).where(func.lower(Account.email) == email.lower()))).scalar_one_or_none()
        if not account:
            print(f"ERROR: no account with email {email}")
            return False
        account.password_hash = hash_password(new_password)
        account.must_change_password = force_change
        account.failed_login_count = 0
        account.locked_until = None
        account.status = "active"
        await db.commit()
        print(f"OK: {account.email} ({account.role_code}) — " + ("must change password at next login" if force_change else "can log in now"))
        return True


def main() -> None:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) != 1:
        print(__doc__)
        sys.exit(1)
    minimum = getattr(settings, "PASSWORD_MIN_LENGTH", 12)
    pwd = getpass.getpass("New password: ")
    if len(pwd) < minimum:
        sys.exit(f"ERROR: at least {minimum} characters")
    if pwd != getpass.getpass("Repeat it: "):
        sys.exit("ERROR: the two passwords differ")
    sys.exit(0 if asyncio.run(reset(args[0], pwd, "--force-change" in sys.argv)) else 1)


if __name__ == "__main__":
    main()
