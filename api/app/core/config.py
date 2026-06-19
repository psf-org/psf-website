from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_file_encoding="utf-8", extra="ignore"
    )

    APP_NAME: str = "PSF Accounts API"
    APP_VERSION: str = "0.2.0"
    APP_ENV: str = "development"
    DEBUG: bool = True

    DATABASE_URL: str
    DATABASE_URL_SYNC: str
    REDIS_URL: str = "redis://127.0.0.1:6379/0"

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
    LOGIN_ATTEMPT_WINDOW_MINUTES: int = 15

    OTP_LENGTH: int = 6
    OTP_EXPIRE_MINUTES: int = 5
    OTP_MAX_ATTEMPTS: int = 5

    CORS_ORIGINS: list[str] = ["http://localhost:3000"]

    INTOUCH_SMS_USERNAME: str = "psf.line"
    INTOUCH_SMS_PASSWORD: str = "psf@123"
    INTOUCH_SMS_SENDER: str = "PSF"

    INTOUCH_SMS_URL: str = "https://www.intouchsms.co.rw/api/sendsms/.json"
    INTOUCH_SMS_DLR_URL: str = "http://www.dlrurl.rw/deliversms/"
    OTP_REQUIRED_ROLES: list[str] = ["R01", "R02"]


settings = Settings()
