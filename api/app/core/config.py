from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    APP_NAME: str = "PSF Accounts API"
    APP_VERSION: str = "0.3.0"
    APP_ENV: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str
    DATABASE_URL_SYNC: str

    APEX_DATABASE_URL: str
    APEX_DATABASE_URL_SYNC: str

    SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    JWT_ISSUER: str = "psf-accounts"
    JWT_AUDIENCE: str = "psf-suite"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    REFRESH_TOKEN_COOKIE_NAME: str = "psf_refresh"
    REFRESH_TOKEN_COOKIE_PATH: str = "/api/v1/auth"
    REFRESH_TOKEN_COOKIE_DOMAIN: str = ""
    REFRESH_TOKEN_COOKIE_SECURE: bool = False
    REFRESH_TOKEN_COOKIE_SAMESITE: str = "lax"

    PASSWORD_MIN_LENGTH: int = 12
    PASSWORD_LOCKOUT_THRESHOLD: int = 5
    PASSWORD_LOCKOUT_MINUTES: int = 30

    CORS_ORIGINS: list[str] = ["http://localhost:3000"]
    UPLOAD_ROOT: str = "./uploads"
    SMS_COST_PER_SEGMENT_RWF: int = 20

    INTOUCH_SMS_USERNAME: str = "psf.line"
    INTOUCH_SMS_PASSWORD: str = "line@123"
    INTOUCH_SMS_SENDER: str = "PSF"
    INTOUCH_SMS_DLR_URL: str = "http://www.dlrurl.rw/deliversms/"
    INTOUCH_SMS_API_URL: str = "https://www.intouchsms.co.rw/api/sendsms/.json"

    # Public site origin, used to build SMS links (accept/decline, manage profile)
    PUBLIC_SITE_URL: str = "http://localhost:3001"

    # Flip once SMTP is wired up in business_connect_notify._send_email
    BC_EMAIL_ENABLED: bool = False


settings = Settings()
