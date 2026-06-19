<<<<<<< HEAD
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, field_validator
from app.core.config import settings


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=255)


class AccountPublic(BaseModel):
    user_id: int
    username: str
    firstname: str
    lastname: str
    full_name: str
    email: str
    role_code: str
    department_code: str | None
    position_code: str | None
    status: str
    profile_photo_path: str | None
    preferred_locale: str
    is_public_visible: bool

    model_config = {"from_attributes": True}


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "Bearer"
    expires_in: int
    user: AccountPublic
    requires_password_change: bool


class RefreshResponse(BaseModel):
    access_token: str
    token_type: str = "Bearer"
    expires_in: int


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=255)
    new_password: str = Field(min_length=12, max_length=255)

    @field_validator("new_password")
    @classmethod
    def validate_strength(cls, v: str) -> str:
        if len(v) < settings.PASSWORD_MIN_LENGTH:
            raise ValueError(
                f"Password must be at least {settings.PASSWORD_MIN_LENGTH} characters"
            )
        if not any(c.isalpha() for c in v):
            raise ValueError("Password must contain at least one letter")
        if not any(c.isdigit() for c in v):
            raise ValueError("Password must contain at least one digit")
        return v
=======
def issue_otp_ticket(
    user_id: int, role_code: str, otp_purpose: str = "login"
) -> tuple[str, int]:
    expires_in = 5 * 60
    exp = _now() + timedelta(seconds=expires_in)
    payload = {
        "sub": str(user_id),
        "role": role_code,
        "iss": settings.JWT_ISSUER,
        "aud": settings.JWT_AUDIENCE,
        "iat": int(_now().timestamp()),
        "exp": int(exp.timestamp()),
        "typ": "otp_ticket",
        "otp_purpose": otp_purpose,
    }
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, expires_in


def decode_otp_ticket(token: str) -> dict:
    payload = jwt.decode(
        token,
        settings.SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        issuer=settings.JWT_ISSUER,
        audience=settings.JWT_AUDIENCE,
    )
    if payload.get("typ") != "otp_ticket":
        raise JWTError("Not an OTP ticket")
    return payload
>>>>>>> feature/auth-otp-sms
