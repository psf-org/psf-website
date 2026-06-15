import asyncio
import secrets
import sys
from datetime import date

from sqlalchemy import text
from argon2 import PasswordHasher

sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parent.parent))

from app.db.session import AsyncSessionLocal


ADMIN = {
    "username": "gad",
    "firstname": "Gad",
    "lastname": "IRADUFASHA",
    "email": "gadi@psf.org.rw",
    "telephone": "250784557411",
    "gender": "male",
    "position_code": "PS100",
    "role_code": "R01",
    "department_code": "DP07",
}


async def main() -> None:
    temp_password = secrets.token_urlsafe(16)
    password_hash = PasswordHasher().hash(temp_password)

    async with AsyncSessionLocal() as db:
        existing = await db.execute(
            text("SELECT user_id FROM accounts WHERE email = :email"),
            {"email": ADMIN["email"]},
        )
        if existing.scalar() is not None:
            print(f"User {ADMIN['email']} already exists. Aborting.")
            sys.exit(1)

        result = await db.execute(
            text(
                """
                INSERT INTO accounts (
                    username, firstname, lastname, gender, telephone, email,
                    position_code, role_code, department_code, status,
                    password_hash, must_change_password, join_date,
                    is_public_visible, ai_indexable, preferred_locale
                ) VALUES (
                    :username, :firstname, :lastname, :gender, :telephone, :email,
                    :position_code, :role_code, :department_code, 'active',
                    :password_hash, TRUE, :today, FALSE, FALSE, 'en'
                ) RETURNING user_id
            """
            ),
            {**ADMIN, "password_hash": password_hash, "today": date.today()},
        )
        user_id = result.scalar()

        await db.execute(
            text(
                """
                INSERT INTO accounts_info (account_id, nationality, country)
                VALUES (:user_id, 'Rwandan', 'Rwanda')
            """
            ),
            {"user_id": user_id},
        )

        await db.execute(
            text(
                """
                INSERT INTO employment_timeline (
                    user_id, position_code, department_code, role_code,
                    started_at, change_reason, notes
                ) VALUES (
                    :user_id, :position_code, :department_code, :role_code,
                    :today, 'hired', 'Initial seed: founding super admin'
                )
            """
            ),
            {"user_id": user_id, **ADMIN, "today": date.today()},
        )

        await db.commit()

    print()
    print("=" * 60)
    print("SUPER ADMIN CREATED — SAVE THIS PASSWORD NOW")
    print("=" * 60)
    print(f"  Email:    {ADMIN['email']}")
    print(f"  Username: {ADMIN['username']}")
    print(f"  Password: {temp_password}")
    print()
    print("You must change this on first login.")
    print("=" * 60)


if __name__ == "__main__":
    asyncio.run(main())
