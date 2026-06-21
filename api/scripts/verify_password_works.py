import asyncio
import sys
from pathlib import Path

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, InvalidHashError, VerificationError
from sqlalchemy import text

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.db.session import AsyncSessionLocal

EMAIL = "gadi@psf.org.rw"
TEST_PASSWORD = "PsfDevTest2026"


async def main() -> None:
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            text(
                "SELECT user_id, status, locked_until, password_hash FROM accounts WHERE email=:e"
            ),
            {"e": EMAIL},
        )
        row = result.first()

    if row is None:
        print(f"FAIL: no account row for {EMAIL}")
        print("Run: .venv/bin/python scripts/seed_first_admin.py")
        return

    print(f"Account user_id  : {row.user_id}")
    print(f"Account status   : {row.status}")
    print(f"Locked until     : {row.locked_until}")
    print(f"Stored hash head : {row.password_hash[:50]}...")

    h = PasswordHasher()
    try:
        h.verify(row.password_hash, TEST_PASSWORD)
        print()
        print(f"PASS: '{TEST_PASSWORD}' verifies against the stored hash.")
        print(
            "Password layer is fine. Any 401/500 from /login is NOT a password issue."
        )
    except VerifyMismatchError:
        print()
        print(f"FAIL: '{TEST_PASSWORD}' does NOT match stored hash.")
        print("Run: .venv/bin/python scripts/reset_password.py")
    except (InvalidHashError, VerificationError) as e:
        print()
        print(f"FAIL: stored hash is malformed — {e}")
        print("Run: .venv/bin/python scripts/reset_password.py")


if __name__ == "__main__":
    asyncio.run(main())
