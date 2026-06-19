import asyncio
import sys
from pathlib import Path
from argon2 import PasswordHasher
from sqlalchemy import text

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.db.session import AsyncSessionLocal

EMAIL = "gadi@psf.org.rw"
NEW_PASSWORD = "PsfDevTemp2026!"


async def main() -> None:
    h = PasswordHasher().hash(NEW_PASSWORD)
    async with AsyncSessionLocal() as db:
        await db.execute(
            text(
                """
                UPDATE accounts
                SET password_hash = :h, must_change_password = TRUE,
                    failed_login_count = 0, locked_until = NULL
                WHERE email = :email
            """
            ),
            {"h": h, "email": EMAIL},
        )
        await db.commit()
    print(f"Password reset for {EMAIL}")
    print(f"New temporary password: {NEW_PASSWORD}")
    print("must_change_password is TRUE — you'll be forced to change on login.")


if __name__ == "__main__":
    asyncio.run(main())
