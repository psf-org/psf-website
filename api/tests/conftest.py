import os
import re
from pathlib import Path


def _local_db_urls() -> None:
    """Use the laptop's database URLs from api/.env (only those two lines); everything else stays test-only."""
    env_file = Path(__file__).resolve().parents[1] / ".env"
    if not env_file.exists():
        return
    for line in env_file.read_text().splitlines():
        m = re.match(r"\s*(DATABASE_URL|APEX_DATABASE_URL)\s*=\s*(.+?)\s*$", line)
        if m:
            os.environ.setdefault(m.group(1), m.group(2).strip("'\""))


_local_db_urls()
os.environ["PSF_ENV_FILE"] = "/dev/null"
os.environ.setdefault("APP_ENV", "test")
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://accounts_app:testpass@127.0.0.1:5432/psf_accounts")
os.environ.setdefault("APEX_DATABASE_URL", "postgresql+asyncpg://apex_app:testpass@127.0.0.1:5432/psf_apex")
os.environ.setdefault("SECRET_KEY", "test-secret-key-that-is-long-enough-for-hs256-0123456789")
os.environ.setdefault("SMS_PROVIDER", "log")
os.environ.setdefault("EMAIL_PROVIDER", "log")
os.environ.setdefault("UPLOAD_ROOT", "/tmp/psf-test-uploads")
os.environ["PSF_SMS_STATE_DIR"] = __import__("tempfile").mkdtemp(prefix="psf-sms-state-")   # GUIDE-029 pause flag
os.environ.setdefault("PREVIEW_MENU_ITEMS", "")  # preview gating is tested on its own (test_step11.py)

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


PURGE_SIGNATURES = (
    "ALTER TABLE document_signatures DISABLE TRIGGER trg_signatures_append_only",
    "DELETE FROM document_signatures WHERE signer_user_id IN (SELECT user_id FROM accounts WHERE username LIKE 'pytest.%')",
    "ALTER TABLE document_signatures ENABLE TRIGGER trg_signatures_append_only",
)


@pytest.fixture(scope="session")
async def users():
    pw = hash_password(PASSWORD)
    async with AccountsSession() as s:
        for q in PURGE_SIGNATURES:
            await s.execute(text(q))
        await s.execute(text("DELETE FROM accounts WHERE username LIKE 'pytest.%'"))
        ids = {}
        for key, (username, email, role) in USERS.items():
            status = "inactive" if key == "inactive" else "active"
            row = await s.execute(text(
                "INSERT INTO accounts (username, firstname, lastname, telephone, email, role_code, status, "
                "password_hash, must_change_password) VALUES (:u, 'Py', :l, '0788000000', :e, :r, :st, :pw, false) "
                "RETURNING user_id"), {"u": username, "l": key.title(), "e": email, "r": role, "st": status, "pw": pw})
            ids[key] = row.scalar_one()
        await s.commit()
    yield ids
    async with AccountsSession() as s:
        await s.execute(text("DELETE FROM login_attempts WHERE email LIKE 'pytest.%'"))
        for q in PURGE_SIGNATURES:
            await s.execute(text(q))
        await s.execute(text("DELETE FROM accounts WHERE username LIKE 'pytest.%'"))
        await s.commit()


async def login(client: httpx.AsyncClient, key: str) -> str:
    r = await client.post("/api/v1/auth/login", json={"email": USERS[key][1], "password": PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]
