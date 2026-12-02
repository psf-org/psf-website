from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

Visibility = Literal["public", "link", "hidden"]
MissionStatus = Literal["draft", "open", "closed", "completed", "cancelled"]


class TradeMissionBase(BaseModel):
    title_en: str = Field(min_length=2, max_length=300)
    title_rw: str | None = Field(None, max_length=300)
    title_fr: str | None = Field(None, max_length=300)
    summary_en: str | None = None
    summary_rw: str | None = None
    summary_fr: str | None = None
    content_en: str | None = None
    content_rw: str | None = None
    content_fr: str | None = None
    destination_country: str = Field(min_length=2, max_length=100)
    destination_city: str | None = Field(None, max_length=100)
    country_iso2: str | None = Field(None, min_length=2, max_length=2)
    country_flag_emoji: str | None = Field(None, max_length=8)
    departure_date: date
    return_date: date
    registration_deadline: date | None = None
    max_participants: int | None = Field(None, ge=1, le=10000)
    lead_organizer_user_id: int | None = None
    target_industries: list[str] = Field(default_factory=list)
    target_cluster_codes: list[str] = Field(default_factory=list)
    cover_image_path: str | None = Field(None, max_length=500)
    gallery_images: list = Field(default_factory=list)
    registration_url: str | None = Field(None, max_length=500)
    status: MissionStatus = "draft"
    is_featured: bool = False
    visibility: Visibility = "hidden"

    @model_validator(mode="after")
    def _dates(self):
        if self.return_date < self.departure_date:
            raise ValueError("return_date must be on or after departure_date")
        if self.registration_deadline and self.registration_deadline > self.return_date:
            raise ValueError("registration_deadline must be before the mission ends")
        return self


class TradeMissionCreate(TradeMissionBase):
    mission_code: str = Field(min_length=2, max_length=50, pattern=r"^[A-Za-z0-9-]+$")
    slug: str = Field(min_length=2, max_length=200, pattern=r"^[a-z0-9][a-z0-9-]*$")


class TradeMissionUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title_en: str | None = Field(None, min_length=2, max_length=300)
    title_rw: str | None = None
    title_fr: str | None = None
    summary_en: str | None = None
    content_en: str | None = None
    destination_country: str | None = Field(None, min_length=2, max_length=100)
    destination_city: str | None = None
    country_iso2: str | None = Field(None, min_length=2, max_length=2)
    country_flag_emoji: str | None = None
    departure_date: date | None = None
    return_date: date | None = None
    registration_deadline: date | None = None
    max_participants: int | None = Field(None, ge=1, le=10000)
    lead_organizer_user_id: int | None = None
    target_industries: list[str] | None = None
    target_cluster_codes: list[str] | None = None
    cover_image_path: str | None = None
    registration_url: str | None = None
    status: MissionStatus | None = None
    is_featured: bool | None = None
    visibility: Visibility | None = None


class AdminTradeMission(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    mission_id: int
    mission_code: str
    slug: str
    title_en: str
    summary_en: str | None
    content_en: str | None
    destination_country: str
    destination_city: str | None
    country_iso2: str | None
    country_flag_emoji: str | None
    departure_date: date
    return_date: date
    registration_deadline: date | None
    max_participants: int | None
    current_participants: int
    lead_organizer_user_id: int | None
    lead_organizer_name_cached: str | None
    target_industries: list
    target_cluster_codes: list
    cover_image_path: str | None
    registration_url: str | None
    status: str
    is_featured: bool
    visibility: str
    share_token: str
    registration_count: int = 0
    created_at: datetime
    updated_at: datetime


class AdminRegistration(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    registration_id: int
    registrant_name: str
    registrant_email: str
    registrant_phone: str | None
    company_name: str | None
    job_title: str | None
    industry: str | None
    is_psf_member: bool
    psf_member_id: str | None
    objectives: str | None
    answers: dict = {}
    status: str
    source: str
    created_at: datetime


class RegistrationStatusUpdate(BaseModel):
    status: Literal["interested", "confirmed", "waitlisted", "cancelled"]


class PublicTradeMissionSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    mission_code: str
    slug: str
    title_en: str
    summary_en: str | None
    destination_country: str
    destination_city: str | None
    country_iso2: str | None
    country_flag_emoji: str | None
    departure_date: date
    return_date: date
    registration_deadline: date | None
    cover_image_path: str | None
    target_industries: list
    status: str
    is_featured: bool


class PublicTradeMissionDetail(PublicTradeMissionSummary):
    content_en: str | None
    gallery_images: list
    lead_organizer_name_cached: str | None
    max_participants: int | None
    current_participants: int
    registration_url: str | None
    accepts_registrations: bool = False
    is_private: bool = False
    form_fields: list[dict] = []
    form_mode: str = "builtin"          # builtin | google
    google_form_url: str | None = None


class RegisterInterestRequest(BaseModel):
    registrant_name: str = Field(min_length=2, max_length=200)
    registrant_email: EmailStr
    registrant_phone: str | None = Field(None, max_length=50)
    company_name: str | None = Field(None, max_length=200)
    job_title: str | None = Field(None, max_length=150)
    industry: str | None = Field(None, max_length=100)
    is_psf_member: bool = False
    psf_member_id: str | None = Field(None, max_length=100)
    cluster_code: str | None = Field(None, max_length=20)
    objectives: str | None = Field(None, max_length=3000)
    answers: dict = Field(default_factory=dict)   # extra fields of this mission's form (key → text, list or bool)

    @field_validator("registrant_name", "company_name", "job_title", "industry", "registrant_phone", "objectives",
                     mode="before")
    @classmethod
    def _strip(cls, v):
        if isinstance(v, str):
            return v.strip() or None
        return v


class RegisterInterestResponse(BaseModel):
    ok: bool
    message: str
    registration_id: int | None = None
    status: str | None = None
