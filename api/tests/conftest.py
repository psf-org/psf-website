import os

os.environ["PSF_ENV_FILE"] = "/dev/null"
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault(
    "DATABASE_URL",
    "postgresql+asyncpg://accounts_app:testpass@127.0.0.1:5432/psf_accounts",
)
os.environ.setdefault(
    "APEX_DATABASE_URL",
    "postgresql+asyncpg://apex_app:testpass@127.0.0.1:5432/psf_apex",
)
os.environ.setdefault(
    "SECRET_KEY", "test-secret-key-that-is-long-enough-for-hs256-0123456789"
)
os.environ.setdefault("SMS_PROVIDER", "log")
os.environ.setdefault("EMAIL_PROVIDER", "log")
os.environ.setdefault("UPLOAD_ROOT", "/tmp/psf-test-uploads")

import httpx
import pytest
from sqlalchemy import text

from app.core.security import hash_password
from app.db.engines import AccountsSession
from app.main import app

PASSWORD = "Correct-Horse-Battery-9"
USERS = {
    "admin": ("pytest.admin", "pytest.admin@psf.org.rw", "R01"),
    "staff": ("pytest.staff", "pytest.staff@psf.org.rw", "R09"),
    "inactive": ("pytest.inactive", "pytest.inactive@psf.org.rw", "R09"),
}


@pytest.fixture(scope="session")
async def client():
    transport = httpx.ASGITransport(app=app, client=("203.0.113.7", 5555))
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        yield c


@pytest.fixture(scope="session")
async def users():
    pw = hash_password(PASSWORD)
    async with AccountsSession() as s:
        await s.execute(text("DELETE FROM accounts WHERE username LIKE 'pytest.%'"))
        ids = {}
        for key, (username, email, role) in USERS.items():
            status = "inactive" if key == "inactive" else "active"
            row = await s.execute(
                text(
                    "INSERT INTO accounts (username, firstname, lastname, telephone, email, role_code, status, "
                    "password_hash, must_change_password) VALUES (:u, 'Py', :l, '0788000000', :e, :r, :st, :pw, false) "
                    "RETURNING user_id"
                ),
                {
                    "u": username,
                    "l": key.title(),
                    "e": email,
                    "r": role,
                    "st": status,
                    "pw": pw,
                },
            )
            ids[key] = row.scalar_one()
        await s.commit()
    yield ids
    async with AccountsSession() as s:
        await s.execute(text("DELETE FROM login_attempts WHERE email LIKE 'pytest.%'"))
        await s.execute(text("DELETE FROM accounts WHERE username LIKE 'pytest.%'"))
        await s.commit()


async def login(client: httpx.AsyncClient, key: str) -> str:
    r = await client.post(
        "/api/v1/auth/login", json={"email": USERS[key][1], "password": PASSWORD}
    )
    assert r.status_code == 200, r.text
    return r.json()["access_token"]
