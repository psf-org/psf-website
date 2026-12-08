import json
import os
from functools import cached_property
from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator, SecretStr
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

CsvList = Annotated[list[str], NoDecode]


def _split_list(v) -> list[str]:
    if v is None or v == "":
        return []
    if isinstance(v, str):
        s = v.strip()
        if s.startswith("["):
            return [str(x).strip() for x in json.loads(s) if str(x).strip()]
        return [x.strip() for x in s.split(",") if x.strip()]
    return list(v)


def _is_local_url(url: str) -> bool:
    host = (url.split("://", 1)[-1].split("/", 1)[0].rsplit(":", 1)[0]).strip("[]").lower()
    return host in {"localhost", "127.0.0.1", "::1", "0.0.0.0"} or host.endswith(".local")


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=os.getenv("PSF_ENV_FILE", ".env"), env_file_encoding="utf-8", extra="ignore")

    APP_NAME: str = "PSF Platform API"
    APP_VERSION: str = "1.0.0"
    APP_ENV: Literal["development", "test", "production"] = "development"
    DEBUG: bool = False
    API_DOCS_ENABLED: bool | None = None

    DATABASE_URL: str
    APEX_DATABASE_URL: str
    DATABASE_URL_SYNC: str = ""
    APEX_DATABASE_URL_SYNC: str = ""
    DB_POOL_SIZE: int = Field(5, ge=1, le=50)
    DB_MAX_OVERFLOW: int = Field(10, ge=0, le=100)
    DB_POOL_RECYCLE_SECONDS: int = 1800

    SECRET_KEY: str = Field(min_length=32)
    JWT_ALGORITHM: Literal["HS256", "HS384", "HS512"] = "HS256"
    JWT_ISSUER: str = "psf-accounts"
    JWT_AUDIENCE: str = "psf-suite"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(15, ge=1, le=240)
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = Field(30, ge=1, le=180)
    JWT_LEEWAY_SECONDS: int = 10

    REFRESH_TOKEN_COOKIE_NAME: str = "psf_refresh"
    REFRESH_TOKEN_COOKIE_PATH: str = "/api/v1/auth"
    REFRESH_TOKEN_COOKIE_DOMAIN: str = ""
    REFRESH_TOKEN_COOKIE_SECURE: bool | None = None
    REFRESH_TOKEN_COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    PASSWORD_MIN_LENGTH: int = Field(12, ge=8)
    # Passwords set before this date must be changed at the next sign-in on/after it (GUIDE-022: first passwords and
    # browser-saved passwords stop working in February 2027). Empty = no deadline.
    PASSWORD_RENEW_FROM: str = "2027-02-08"
    # GUIDE-029: first two months after go-live staff cannot change their own password; IT sets it for them.
    # Before this date: no self-change, no forced change after an IT reset. Empty = no pause.
    PASSWORD_SELF_CHANGE_FROM: str = "2027-02-08"
    # Who may type a password for another person (Staff → Set password). Comma-separated e-mails; empty = every super admin.
    PASSWORD_ADMINS: str = ""
    PASSWORD_LOCKOUT_THRESHOLD: int = Field(5, ge=1)
    PASSWORD_LOCKOUT_MINUTES: int = Field(30, ge=1)
    LOGIN_ATTEMPT_WINDOW_MINUTES: int = 15

    OTP_LENGTH: int = Field(6, ge=4, le=10)
    OTP_EXPIRE_MINUTES: int = Field(5, ge=1, le=60)
    OTP_MAX_ATTEMPTS: int = Field(5, ge=1, le=20)
    OTP_REQUIRED_ROLES: CsvList = []

    CORS_ORIGINS: CsvList = ["http://localhost:3000", "http://localhost:3001"]
    TRUSTED_PROXIES: CsvList = ["127.0.0.1", "::1"]

    UPLOAD_ROOT: str = "./uploads"
    UPLOAD_MAX_IMAGE_MB: int = Field(20, ge=1, le=50)   # phone photos are accepted; every image is resized + WebP-compressed
    UPLOAD_MAX_PDF_MB: int = Field(25, ge=1, le=100)

    SMS_PROVIDER: Literal["intouch", "log", "disabled"] = "intouch"
    SMS_COST_PER_SEGMENT_RWF: int = 20
    INTOUCH_SMS_USERNAME: str = ""
    INTOUCH_SMS_PASSWORD: str = ""
    INTOUCH_SMS_SENDER: str = "PSF"
    INTOUCH_SMS_DLR_URL: str = "http://www.dlrurl.rw/deliversms/"
    INTOUCH_SMS_API_URL: str = "https://www.intouchsms.co.rw/api/sendsms/.json"
    INTOUCH_SMS_TIMEOUT_SECONDS: float = 30.0
    # True = always send as unicode, exactly like the script that lands (70 characters per SMS part).
    INTOUCH_SMS_ALWAYS_UNICODE: bool = True

    EMAIL_PROVIDER: Literal["smtp", "log", "disabled"] = "disabled"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_SECURITY: Literal["starttls", "ssl", "none"] = "starttls"
    SMTP_TIMEOUT_SECONDS: float = 20.0
    EMAIL_FROM: str = "no-reply@psf.org.rw"
    EMAIL_FROM_NAME: str = "Private Sector Federation"
    EMAIL_REPLY_TO: str = ""

    PUBLIC_SITE_URL: str = "http://localhost:3001"
    ACCOUNTS_SITE_URL: str = "http://localhost:3000"
    REVALIDATE_SECRET: str = ""
    PUBLIC_REVALIDATE_URL: str = ""
    BC_EMAIL_ENABLED: bool = False

    VIEW_DEDUP_MINUTES: int = Field(30, ge=1, le=1440)

    M365_TENANT_ID: str = ""
    M365_CLIENT_ID: str = ""
    M365_CLIENT_SECRET: SecretStr | None = None
    M365_SENDER: str = ""
    M365_TEAMS_WEBHOOK_URL: str = ""

    # builtin: PSF facts + staff answers + site content (no external service). ollama: same, plus a small model on
    # this server writing the reply from them (privacy kept). remote: a separate AI service (AI_ENGINE_URL).
    AI_PROVIDER: str = Field("builtin", pattern="^(builtin|remote|ollama)$")
    AI_MODEL: str = "qwen2.5:1.5b"
    AI_LLM_TIMEOUT: float = Field(12.0, ge=2, le=60)   # seconds; slower → the visitor gets the fast answer instead
    AI_ENGINE_URL: str = ""
    AI_ENGINE_KEY: SecretStr | None = None

    SIGNING_PEPPER: SecretStr | None = None
    REPORT_SIGNATURE_REQUIRED: bool = False

    # Dashboard pages still being finished: only PREVIEW_USERS (usernames) see them in the menu and can open them.
    # Open a page to everyone who has the privilege by removing its key (keys: app/modules/access/menu.py).
    PREVIEW_MENU_ITEMS: CsvList = [
        "system.health", "people.hr", "content.posters", "content.announcements", "content.banners",
        "engage.missions", "engage.connect", "engage.connect_profiles", "engage.connect_meetings", "engage.connect_venues",
    ]
    PREVIEW_USERS: CsvList = ["gad"]

    BACKUP_DIR: str = "/var/backups/psf"
    # GUIDE-028C: the dashboard asks nginx on this server which certificate it serves (temporary / free / paid, days left).
    # None = on in production, off on the laptop and in tests.
    CERT_CHECK: bool | None = None
    CERT_CHECK_HOST: str = "127.0.0.1"
    BACKUP_MAX_AGE_HOURS: int = Field(26, ge=1, le=24 * 31)

    @field_validator("CORS_ORIGINS", "TRUSTED_PROXIES", "OTP_REQUIRED_ROLES", "PREVIEW_MENU_ITEMS", "PREVIEW_USERS", mode="before")
    @classmethod
    def _lists(cls, v):
        return _split_list(v)

    @field_validator("CORS_ORIGINS", mode="after")
    @classmethod
    def _strip_slash(cls, v: list[str]) -> list[str]:
        return [o.rstrip("/") for o in v]

    @model_validator(mode="after")
    def _derive(self):
        if not self.DATABASE_URL_SYNC:
            self.DATABASE_URL_SYNC = self.DATABASE_URL.replace("+asyncpg", "+psycopg")
        if not self.APEX_DATABASE_URL_SYNC:
            self.APEX_DATABASE_URL_SYNC = self.APEX_DATABASE_URL.replace("+asyncpg", "+psycopg")
        if self.REFRESH_TOKEN_COOKIE_SECURE is None:
            self.REFRESH_TOKEN_COOKIE_SECURE = self.APP_ENV == "production"
        if self.API_DOCS_ENABLED is None:
            self.API_DOCS_ENABLED = self.APP_ENV != "production"
        if self.APP_ENV == "production":
            if self.DEBUG:
                raise ValueError("DEBUG must be false when APP_ENV=production")
            if self.REFRESH_TOKEN_COOKIE_SAMESITE == "none" and not self.REFRESH_TOKEN_COOKIE_SECURE:
                raise ValueError("SameSite=None cookies require REFRESH_TOKEN_COOKIE_SECURE=true")
            public = {"PUBLIC_SITE_URL": [self.PUBLIC_SITE_URL], "ACCOUNTS_SITE_URL": [self.ACCOUNTS_SITE_URL],
                      "CORS_ORIGINS": self.CORS_ORIGINS}
            for name, values in public.items():
                bad = [v for v in values if _is_local_url(v) or not v.startswith("https://")]
                if bad:
                    raise ValueError(f"{name} must use public https URLs in production, got {bad}")
        return self

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    @cached_property
    def sms_configured(self) -> bool:
        return self.SMS_PROVIDER != "intouch" or bool(self.INTOUCH_SMS_USERNAME and self.INTOUCH_SMS_PASSWORD)

    @cached_property
    def email_configured(self) -> bool:
        return self.EMAIL_PROVIDER != "smtp" or bool(self.SMTP_HOST and self.EMAIL_FROM)


settings = Settings()
