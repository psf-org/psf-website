import asyncio
import secrets
import sys
from datetime import date
from pathlib import Path

from argon2 import PasswordHasher
from sqlalchemy import text

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from app.db.session import AsyncSessionLocal

USERS = [
    {
        "username": "test_admin",
        "firstname": "Test",
        "lastname": "Admin",
        "email": "test_admin@psf.org.rw",
        "telephone": "250788111222",
        "role_code": "R02",
        "department_code": "DP07",
        "position_code": "PS101",
    },
    {
        "username": "test_editor",
        "firstname": "Test",
        "lastname": "Editor",
        "email": "test_editor@psf.org.rw",
        "telephone": "250788222333",
        "role_code": "R03",
        "department_code": "DP02",
        "position_code": "PS22",
    },
    {
        "username": "test_staff",
        "firstname": "Test",
        "lastname": "Staff",
        "email": "test_staff@psf.org.rw",
        "telephone": "250788333444",
        "role_code": "R09",
        "department_code": "DP03",
        "position_code": "PS17",
    },
]

DEFAULT_PWD = "TestPass2026!Verify"


async def main():
    hasher = PasswordHasher()
    password_hash = hasher.hash(DEFAULT_PWD)

    async with AsyncSessionLocal() as db:
        for u in USERS:
            existing = await db.execute(
                text("SELECT user_id FROM accounts WHERE email = :email"),
                {"email": u["email"]},
            )
            if existing.scalar() is not None:
                print(f"skip — {u['email']} already exists")
                continue

            result = await db.execute(
                text(
                    """
                    INSERT INTO accounts (
                        username, firstname, lastname, gender, telephone, email,
                        position_code, role_code, department_code, status,
                        password_hash, must_change_password, join_date,
                        is_public_visible, ai_indexable, preferred_locale
                    ) VALUES (
                        :username, :firstname, :lastname, 'unspecified', :telephone, :email,
                        :position_code, :role_code, :department_code, 'active',
                        :password_hash, FALSE, :today, FALSE, FALSE, 'en'
                    ) RETURNING user_id
                """
                ),
                {**u, "password_hash": password_hash, "today": date.today()},
            )
            user_id = result.scalar()
            await db.execute(
                text(
                    """
                    INSERT INTO employment_timeline (
                        user_id, position_code, department_code, role_code,
                        started_at, change_reason, notes
                    ) VALUES (
                        :user_id, :position_code, :department_code, :role_code,
                        :today, 'hired', 'Test user for RBAC verification'
                    )
                """
                ),
                {"user_id": user_id, **u, "today": date.today()},
            )
            print(f"created — {u['email']} (role {u['role_code']}, user_id {user_id})")

        await db.commit()

    print()
    print("Test users created. All share password:")
    print(f"  {DEFAULT_PWD}")
    print()
    print("Use these to verify RBAC:")
    for u in USERS:
        print(f"  {u['email']:30}  role={u['role_code']}")


if __name__ == "__main__":
    asyncio.run(main())
