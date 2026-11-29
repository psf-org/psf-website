import pytest
from pydantic import ValidationError

from app.core.config import Settings

BASE = dict(DATABASE_URL="postgresql+asyncpg://u:p@h/a", APEX_DATABASE_URL="postgresql+asyncpg://u:p@h/b",
            SECRET_KEY="x" * 40, _env_file=None)


def test_cors_accepts_json_and_csv():
    assert Settings(**BASE, CORS_ORIGINS='["https://psf.org.rw/","https://accounts.psf.org.rw"]').CORS_ORIGINS == [
        "https://psf.org.rw", "https://accounts.psf.org.rw"]
    assert Settings(**BASE, CORS_ORIGINS="https://a.rw, https://b.rw").CORS_ORIGINS == ["https://a.rw", "https://b.rw"]


PROD = {**BASE, "APP_ENV": "production", "PUBLIC_SITE_URL": "https://psf.org.rw",
        "ACCOUNTS_SITE_URL": "https://accounts.psf.org.rw",
        "CORS_ORIGINS": "https://psf.org.rw,https://www.psf.org.rw,https://accounts.psf.org.rw"}


def test_production_rejects_localhost_and_http():
    for bad in ({"PUBLIC_SITE_URL": "http://localhost:3001"}, {"ACCOUNTS_SITE_URL": "http://accounts.psf.org.rw"},
                {"CORS_ORIGINS": "https://psf.org.rw,http://127.0.0.1:3000"}):
        with pytest.raises(ValidationError, match="public https"):
            Settings(**{**PROD, **bad})


def test_production_defaults_are_secure():
    s = Settings(**PROD)
    assert s.REFRESH_TOKEN_COOKIE_SECURE is True and s.API_DOCS_ENABLED is False
    d = Settings(**BASE, APP_ENV="development")
    assert d.REFRESH_TOKEN_COOKIE_SECURE is False and d.API_DOCS_ENABLED is True


def test_rejects_short_secret_and_debug_in_production():
    with pytest.raises(ValidationError):
        Settings(**{**BASE, "SECRET_KEY": "short"})
    with pytest.raises(ValidationError):
        Settings(**PROD, DEBUG=True)


def test_sync_urls_derived():
    s = Settings(**BASE)
    assert s.DATABASE_URL_SYNC == "postgresql+psycopg://u:p@h/a"


def test_no_secret_defaults():
    s = Settings(**BASE)
    assert s.INTOUCH_SMS_USERNAME == "" and s.INTOUCH_SMS_PASSWORD == "" and s.SMTP_PASSWORD == ""
