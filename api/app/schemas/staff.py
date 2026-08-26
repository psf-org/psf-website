from datetime import date, datetime
from pydantic import BaseModel, EmailStr, Field, field_validator


class StaffListItem(BaseModel):
    user_id: int
    username: str
    full_name: str
    email: str
    telephone: str
    role_code: str
    department_code: str | None
    position_code: str | None
    status: str
    last_login_at: datetime | None
    join_date: date | None
    profile_photo_path: str | None

    model_config = {"from_attributes": True}


class StaffListResponse(BaseModel):
    items: list[StaffListItem]
    total: int
    page: int
    size: int
    pages: int


class StaffCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    firstname: str = Field(min_length=1, max_length=150)
    lastname: str = Field(min_length=1, max_length=150)
    email: EmailStr
    telephone: str | None = Field(None, max_length=20)
    gender: str = "unspecified"
    role_code: str = Field(min_length=2, max_length=5)
    department_code: str | None = None
    position_code: str | None = None
    join_date: date | None = None

    @field_validator("gender")
    @classmethod
    def _g(cls, v):
        if v and v not in {"male", "female", "unspecified"}:
            raise ValueError("Invalid gender")
        return v


class StaffUpdate(BaseModel):
    firstname: str | None = Field(None, min_length=1, max_length=150)
    lastname: str | None = Field(None, min_length=1, max_length=150)
    email: EmailStr | None = None
    telephone: str | None = Field(None, max_length=20)
    role_code: str | None = Field(None, min_length=2, max_length=5)
    department_code: str | None = None
    position_code: str | None = None
    biography: str | None = Field(None, max_length=5000)
    title_override: str | None = Field(None, max_length=150)
    join_date: date | None = None
    is_public_visible: bool | None = None
    must_change_password: bool | None = None

    @field_validator("telephone")
    @classmethod
    def _tel(cls, v):
        if v is None:
            return v
        import re

        if not re.match(r"^\+?[0-9]{9,15}$", v.strip()):
            raise ValueError("Invalid telephone format")
        return v.strip()


class StaffDetailResponse(StaffListItem):
    firstname: str
    lastname: str
    biography: str
    gender: str
    is_public_visible: bool
    must_change_password: bool
    failed_login_count: int
    locked_until: datetime | None
    created_at: datetime
    updated_at: datetime


class StaffCreateResponse(BaseModel):
    user_id: int
    username: str
    email: str
    initial_password: str
    message: str = (
        "Staff created. Communicate the initial password securely. They must change it on first login."
    )


class PasswordResetResponse(BaseModel):
    new_temporary_password: str
    message: str = "Temporary password issued. They must change it on next login."
