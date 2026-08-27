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
    telephone: str = Field(min_length=9, max_length=20)
    gender: str = "unspecified"
    role_code: str = Field(min_length=2, max_length=5)
    department_code: str = Field(min_length=2, max_length=5)
    position_code: str = Field(min_length=2, max_length=6)
    join_date: date
    initial_password: str | None = Field(None, min_length=12, max_length=255)

    @field_validator("username")
    @classmethod
    def validate_username(cls, v):
        import re

        if not re.match(r"^[a-z][a-z0-9_.]{2,49}$", v):
            raise ValueError(
                "Username must start with a letter; lowercase letters, digits, dots, and underscores only"
            )
        return v

    @field_validator("gender")
    @classmethod
    def validate_gender(cls, v):
        if v not in {"male", "female", "unspecified"}:
            raise ValueError("Invalid gender")
        return v


class StaffUpdate(BaseModel):
    firstname: str | None = Field(None, min_length=1, max_length=150)
    lastname: str | None = Field(None, min_length=1, max_length=150)
    email: EmailStr | None = None
    telephone: str | None = Field(None, min_length=9, max_length=20)
    role_code: str | None = None
    department_code: str | None = None
    position_code: str | None = None
    biography: str | None = Field(None, max_length=5000)
    is_public_visible: bool | None = None
    must_change_password: bool | None = None
    join_date: date | None = None
    title_override: str | None = Field(None, max_length=200)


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


# ---------------------------------------------------------------------------
# Employment history — foundation for employment cards & performance contracts
# (These were referenced by app/api/v1/staff.py but never added — the cause
#  of ImportError: cannot import name 'EmploymentHistoryResponse')
# ---------------------------------------------------------------------------
class EmploymentTimelineItem(BaseModel):
    timeline_id: int
    position_code: str | None = None
    position_name: str | None = None
    department_code: str | None = None
    department_name: str | None = None
    role_code: str | None = None
    started_at: date | None = None
    ended_at: date | None = None
    change_reason: str | None = None
    notes: str | None = None
    is_current: bool = False


class EmploymentHistoryResponse(BaseModel):
    user_id: int
    full_name: str
    current_position: str | None = None
    current_department: str | None = None
    join_date: date | None = None
    tenure_days: int | None = None
    items: list[EmploymentTimelineItem] = Field(default_factory=list)
