"""
Reset a user's password without forcing a password change on next login.

Usage:
  python scripts/reset_password.py <email> <new_password> [--force-change]

Without --force-change, must_change_password is set to FALSE so the user can
log in directly with the new password.
"""

import asyncio
import sys
from sqlalchemy import select
from app.db.session import AsyncSessionLocal
from app.models import Account
from app.services.password import hash_password


async def reset(email: str, new_password: str, force_change: bool = False):
    async with AsyncSessionLocal() as db:
        account = (
            await db.execute(select(Account).where(Account.email == email))
        ).scalar_one_or_none()
        if not account:
            print(f"ERROR: No account with email {email}")
            return False

        account.password_hash = hash_password(new_password)
        account.must_change_password = force_change
        account.failed_login_count = 0
        account.locked_until = None
        await db.commit()

        flag = (
            "must_change_password=TRUE" if force_change else "ready to login directly"
        )
        print(f"OK: {email} — {flag}")
        return True


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__)
        sys.exit(1)
    email = sys.argv[1]
    pwd = sys.argv[2]
    force_change = "--force-change" in sys.argv
    ok = asyncio.run(reset(email, pwd, force_change=force_change))
    sys.exit(0 if ok else 1)
