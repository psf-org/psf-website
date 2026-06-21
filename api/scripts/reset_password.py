import asyncio
import sys
from pathlib import Path
from argon2 import PasswordHasher
from sqlalchemy import text

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.db.session import AsyncSessionLocal


EMAIL = "gadi@psf.org.rw"
NEW_PASSWORD = "PsfDevTest2026"


async def main() -> None:
    h = PasswordHasher().hash(NEW_PASSWORD)
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            text(
                """
                UPDATE accounts
                SET password_hash = :h,
                    must_change_password = FALSE,
                    failed_login_count = 0,
                    locked_until = NULL,
                    status = 'active'
                WHERE email = :email
                RETURNING user_id, role_code
            """
            ),
            {"h": h, "email": EMAIL},
        )
        row = result.first()
        await db.commit()

    if row:
        print(f"OK — {EMAIL} (user_id={row[0]}, role={row[1]})")
        print(f"Password: {NEW_PASSWORD}")
        print("must_change_password=FALSE → you can log in directly to dashboard")
    else:
        print(f"FAIL — no account with email {EMAIL}")


if __name__ == "__main__":
    asyncio.run(main())
