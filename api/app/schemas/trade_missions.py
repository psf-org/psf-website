from datetime import date, datetime
from pydantic import BaseModel, Field, EmailStr, ConfigDict


class TradeMissionBase(BaseModel):
    title_en: str = Field(min_length=2, max_length=300)
    title_rw: str | None = None
    title_fr: str | None = None
    summary_en: str | None = None
    summary_rw: str | None = None
    summary_fr: str | None = None
    content_en: str | None = None
    content_rw: str | None = None
    content_fr: str | None = None
    destination_country: str = Field(min_length=2, max_length=100)
    destination_city: str | None = None
    country_iso2: str | None = Field(None, min_length=2, max_length=2)
    country_flag_emoji: str | None = None
    departure_date: date
    return_date: date
    registration_deadline: date | None = None
    max_participants: int | None = Field(None, ge=1, le=10000)
    lead_organizer_user_id: int | None = None
    target_industries: list[str] = Field(default_factory=list)
    target_cluster_codes: list[str] = Field(default_factory=list)
    cover_image_path: str | None = None
    gallery_images: list = Field(default_factory=list)
    registration_url: str | None = None
    status: str = Field(
        default="draft", pattern="^(draft|open|closed|completed|cancelled)$"
    )
    is_featured: bool = False
    is_publicly_visible: bool = False


class TradeMissionCreate(TradeMissionBase):
    mission_code: str = Field(min_length=2, max_length=50)
    slug: str = Field(min_length=2, max_length=200)


class TradeMissionUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")
    title_en: str | None = None
    title_rw: str | None = None
    title_fr: str | None = None
    summary_en: str | None = None
    content_en: str | None = None
    destination_country: str | None = None
    destination_city: str | None = None
    country_iso2: str | None = None
    departure_date: date | None = None
    return_date: date | None = None
    registration_deadline: date | None = None
    max_participants: int | None = None
    lead_organizer_user_id: int | None = None
    target_industries: list[str] | None = None
    target_cluster_codes: list[str] | None = None
    cover_image_path: str | None = None
    registration_url: str | None = None
    status: str | None = None
    is_featured: bool | None = None
    is_publicly_visible: bool | None = None


class AdminTradeMission(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    mission_id: int
    mission_code: str
    slug: str
    title_en: str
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
    is_publicly_visible: bool
    created_at: datetime
    updated_at: datetime


class PublicTradeMissionSummary(BaseModel):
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


class RegisterInterestRequest(BaseModel):
    registrant_name: str = Field(min_length=2, max_length=200)
    registrant_email: EmailStr
    registrant_phone: str | None = None
    company_name: str | None = None
    job_title: str | None = None
    industry: str | None = None
    is_psf_member: bool = False
    psf_member_id: str | None = None
    cluster_code: str | None = None
    objectives: str | None = None


class RegisterInterestResponse(BaseModel):
    ok: bool
    message: str
    registration_id: int | None = None
