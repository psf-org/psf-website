from datetime import date, datetime
from pydantic import BaseModel, EmailStr, Field, field_validator


class AccountsInfoPublic(BaseModel):
    private_email: str | None = None
    phone_line2: str | None = None
    birthday: date | None = None
    nid_number: str | None = None
    nationality: str = "Rwandan"
    marital_status: str | None = None
    address_line1: str | None = None
    address_line2: str | None = None
    city: str | None = None
    province: str | None = None
    country: str = "Rwanda"
    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None
    emergency_contact_relationship: str | None = None
    blood_type: str | None = None

    model_config = {"from_attributes": True}


class AccountsInfoUpdate(BaseModel):
    private_email: EmailStr | None = None
    phone_line2: str | None = Field(None, max_length=20)
    birthday: date | None = None
    marital_status: str | None = None
    address_line1: str | None = Field(None, max_length=255)
    address_line2: str | None = Field(None, max_length=255)
    city: str | None = Field(None, max_length=100)
    province: str | None = Field(None, max_length=50)
    country: str | None = Field(None, max_length=50)
    emergency_contact_name: str | None = Field(None, max_length=200)
    emergency_contact_phone: str | None = Field(None, max_length=20)
    emergency_contact_relationship: str | None = Field(None, max_length=50)
    blood_type: str | None = None

    @field_validator("marital_status")
    @classmethod
    def validate_marital(cls, v):
        if v and v not in {
            "single",
            "married",
            "divorced",
            "widowed",
            "prefer_not_say",
        }:
            raise ValueError("Invalid marital status")
        return v

    @field_validator("blood_type")
    @classmethod
    def validate_blood(cls, v):
        if v and v not in {"A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"}:
            raise ValueError("Invalid blood type")
        return v


class EmploymentTimelineEntry(BaseModel):
    timeline_id: int
    position_code: str
    department_code: str
    role_code: str
    started_at: date
    ended_at: date | None
    change_reason: str | None
    notes: str | None

    model_config = {"from_attributes": True}


class ProfileResponse(BaseModel):
    user_id: int
    username: str
    email: str
    role_code: str
    department_code: str | None
    position_code: str | None
    status: str

    firstname: str
    lastname: str
    full_name: str
    gender: str
    telephone: str
    biography: str
    preferred_locale: str

    profile_photo_path: str | None
    join_date: date | None
    last_login_at: datetime | None
    must_change_password: bool

    info: AccountsInfoPublic | None = None
    timeline: list[EmploymentTimelineEntry] = []

    model_config = {"from_attributes": True}


class ProfileUpdate(BaseModel):
    firstname: str | None = Field(None, min_length=1, max_length=150)
    lastname: str | None = Field(None, min_length=1, max_length=150)
    biography: str | None = Field(None, max_length=5000)
    telephone: str | None = Field(None, max_length=20)
    preferred_locale: str | None = None
    gender: str | None = None
    info: AccountsInfoUpdate | None = None

    @field_validator("preferred_locale")
    @classmethod
    def validate_locale(cls, v):
        if v and v not in {"en", "rw", "fr"}:
            raise ValueError("Invalid locale")
        return v

    @field_validator("gender")
    @classmethod
    def validate_gender(cls, v):
        if v and v not in {"male", "female", "unspecified"}:
            raise ValueError("Invalid gender")
        return v

    @field_validator("telephone")
    @classmethod
    def validate_telephone(cls, v):
        if v is None:
            return v
        import re

        if not re.match(r"^\+?[0-9]{9,15}$", v.strip()):
            raise ValueError("Invalid telephone format")
        return v.strip()


class AvatarUploadResponse(BaseModel):
    profile_photo_path: str
    width_px: int
    height_px: int
    file_size_bytes: int
