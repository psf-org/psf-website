<<<<<<< HEAD
import secrets
import hashlib
from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
from app.core.config import settings


def _now() -> datetime:
    return datetime.now(timezone.utc)


def issue_access_token(
    user_id: int, role_code: str, extra_claims: dict | None = None
) -> tuple[str, int]:
    expires_in = settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60
=======
def issue_otp_ticket(
    user_id: int, role_code: str, otp_purpose: str = "login"
) -> tuple[str, int]:
    expires_in = 5 * 60
>>>>>>> feature/auth-otp-sms
    exp = _now() + timedelta(seconds=expires_in)
    payload = {
        "sub": str(user_id),
        "role": role_code,
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "iat": int(_now().timestamp()),
        "exp": int(exp.timestamp()),
<<<<<<< HEAD
        "typ": "access",
    }
    if extra_claims:
        payload.update(extra_claims)
=======
        "typ": "otp_ticket",
        "otp_purpose": otp_purpose,
    }
>>>>>>> feature/auth-otp-sms
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, expires_in


<<<<<<< HEAD
def decode_access_token(token: str) -> dict:
    return jwt.decode(
=======
def decode_otp_ticket(token: str) -> dict:
    payload = jwt.decode(
>>>>>>> feature/auth-otp-sms
        token,
        settings.SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        issuer=settings.JWT_ISSUER,
        audience=settings.JWT_AUDIENCE,
    )
<<<<<<< HEAD


def generate_refresh_token() -> tuple[str, str, datetime]:
    raw = secrets.token_urlsafe(32)
    hashed = hashlib.sha256(raw.encode()).hexdigest()
    expires_at = _now() + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS)
    return raw, hashed, expires_at


def hash_refresh_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()
=======
    if payload.get("typ") != "otp_ticket":
        raise JWTError("Not an OTP ticket")
    return payload
>>>>>>> feature/auth-otp-sms
