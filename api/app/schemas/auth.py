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
    staff_code: str | None = None
    privileges: list[str] = []
    temporary_roles: list[str] = []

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
