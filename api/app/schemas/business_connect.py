from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field, ConfigDict, field_validator

CLUSTERS = {"agriculture", "trade", "industry", "service", "specialized", "unassigned"}
PROFILE_TYPES = {
    "company",
    "institution",
    "government",
    "individual",
    "cooperative",
    "startup",
}
PURPOSES = {"explore", "buy", "supply", "invest", "partner", "distribute", "other"}


# ---------- Sectors ----------
class SectorPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    sector_id: int
    slug: str
    name_en: str
    cluster: str
    icon: str | None = None
    description_en: str | None = None


class SectorWithCount(SectorPublic):
    profile_count: int = 0


# ---------- Profiles ----------
class ProfilePhotoIn(BaseModel):
    image_path: str = Field(max_length=500)
    caption: str | None = Field(None, max_length=300)
    display_order: int = 0


class ProfilePhotoOut(ProfilePhotoIn):
    photo_id: int
    model_config = ConfigDict(from_attributes=True)


class SocialLinks(BaseModel):
    linkedin: str | None = None
    twitter: str | None = None
    instagram: str | None = None
    facebook: str | None = None
    youtube: str | None = None


class ProfileRegister(BaseModel):
    display_name: str = Field(min_length=2, max_length=300)
    legal_name: str | None = Field(None, max_length=300)
    profile_type: str = "company"
    tagline: str | None = Field(None, max_length=300)
    about_en: str | None = Field(None, max_length=5000)
    year_founded: int | None = Field(None, ge=1800, le=2100)
    employee_band: str | None = None

    sector_id: int | None = None
    cluster: str = "unassigned"
    tags: list[str] = Field(default_factory=list)

    offers_en: str | None = Field(None, max_length=3000)
    seeks_en: str | None = Field(None, max_length=3000)
    interests: list[str] = Field(default_factory=list)

    country: str = Field(default="Rwanda", max_length=100)
    province_state: str | None = Field(None, max_length=120)
    city: str | None = Field(None, max_length=120)
    address_line: str | None = Field(None, max_length=300)
    latitude: float | None = None
    longitude: float | None = None

    website: str | None = Field(None, max_length=300)
    phone: str = Field(min_length=9, max_length=30)
    whatsapp: str | None = Field(None, max_length=30)
    email: str | None = Field(None, max_length=300)
    socials: SocialLinks = Field(default_factory=SocialLinks)

    contact_name: str = Field(min_length=2, max_length=200)
    contact_position: str | None = Field(None, max_length=150)
    preferred_language: str = "en"

    is_psf_member: bool = False
    membership_no: str | None = Field(None, max_length=50)
    tin: str | None = Field(None, max_length=30)

    @field_validator("profile_type")
    @classmethod
    def _ptype(cls, v):
        if v not in PROFILE_TYPES:
            raise ValueError(f"profile_type must be one of {sorted(PROFILE_TYPES)}")
        return v

    @field_validator("cluster")
    @classmethod
    def _cluster(cls, v):
        if v not in CLUSTERS:
            raise ValueError(f"cluster must be one of {sorted(CLUSTERS)}")
        return v

    @field_validator("preferred_language")
    @classmethod
    def _lang(cls, v):
        if v not in {"en", "rw", "fr"}:
            raise ValueError("preferred_language must be en, rw, or fr")
        return v


class ProfileUpdate(BaseModel):
    display_name: str | None = Field(None, max_length=300)
    legal_name: str | None = None
    profile_type: str | None = None
    tagline: str | None = Field(None, max_length=300)
    about_en: str | None = None
    year_founded: int | None = None
    employee_band: str | None = None
    sector_id: int | None = None
    cluster: str | None = None
    tags: list[str] | None = None
    offers_en: str | None = None
    seeks_en: str | None = None
    interests: list[str] | None = None
    country: str | None = None
    province_state: str | None = None
    city: str | None = None
    address_line: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    website: str | None = None
    phone: str | None = None
    whatsapp: str | None = None
    email: str | None = None
    socials: SocialLinks | None = None
    contact_name: str | None = None
    contact_position: str | None = None
    preferred_language: str | None = None
    is_psf_member: bool | None = None
    membership_no: str | None = None
    tin: str | None = None
    open_to_requests: bool | None = None


class ProfileCard(BaseModel):
    """Directory grid item — enough to decide 'do I want to meet them'."""

    model_config = ConfigDict(from_attributes=True)
    profile_id: int
    slug: str
    display_name: str
    profile_type: str
    tagline: str | None = None
    logo_path: str | None = None
    cover_image_path: str | None = None
    country: str
    city: str | None = None
    cluster: str
    sector_id: int | None = None
    offers_en: str | None = None
    is_psf_member: bool = False
    is_featured: bool = False
    open_to_requests: bool = True
    is_exhibitor: bool = False


class ProfileDetail(ProfileCard):
    """Full public profile — the worldwide-facing page."""

    legal_name: str | None = None
    about_en: str | None = None
    year_founded: int | None = None
    employee_band: str | None = None
    tags: list = []
    seeks_en: str | None = None
    interests: list = []
    province_state: str | None = None
    address_line: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    website: str | None = None
    whatsapp: str | None = None
    socials: dict = {}
    contact_position: str | None = None
    stand_no: str | None = None
    photos: list[ProfilePhotoOut] = []


class ProfileAdmin(ProfileDetail):
    """Everything, incl. contact PII — admin only."""

    phone: str
    email: str | None = None
    contact_name: str
    preferred_language: str
    source: str
    external_ref: str | None = None
    status: str
    is_public_visible: bool
    tin: str | None = None
    membership_no: str | None = None
    verified_at: datetime | None = None
    verified_by_name_cached: str | None = None
    created_at: datetime


class ProfileList(BaseModel):
    items: list[ProfileCard]
    total: int
    page: int
    size: int
    pages: int


class ProfileAdminList(BaseModel):
    items: list[ProfileAdmin]
    total: int
    page: int
    size: int
    pages: int


class ProfileStatusUpdate(BaseModel):
    status: str = Field(pattern="^(pending|verified|rejected|suspended)$")
    is_public_visible: bool | None = None
    is_featured: bool | None = None


# ---------- Venues ----------
class VenuePublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    venue_id: int
    name: str
    slug: str
    venue_type: str
    capacity: int
    address: str | None = None


class VenueCreate(BaseModel):
    name: str = Field(min_length=2, max_length=150)
    slug: str = Field(min_length=2, max_length=120)
    venue_type: str = Field(
        default="psf_office", pattern="^(psf_office|expo_ground|external|virtual)$"
    )
    address: str | None = None
    capacity: int = Field(default=4, ge=1, le=5000)
    open_from: str = "08:00"
    open_to: str = "18:00"
    is_bookable: bool = True
    display_order: int = 0


class VenueUpdate(BaseModel):
    name: str | None = None
    venue_type: str | None = None
    address: str | None = None
    capacity: int | None = Field(None, ge=1, le=5000)
    open_from: str | None = None
    open_to: str | None = None
    is_bookable: bool | None = None
    display_order: int | None = None


# ---------- Requests ----------
class ProposedWindow(BaseModel):
    starts_at: datetime
    ends_at: datetime

    @field_validator("ends_at")
    @classmethod
    def _order(cls, v, info):
        s = info.data.get("starts_at")
        if s and v <= s:
            raise ValueError("ends_at must be after starts_at")
        return v


class RequestCreate(BaseModel):
    requester_id: int | None = None
    requester: ProfileRegister | None = None  # register inline if new
    target_slug: str
    connect_purpose: str = "explore"
    subject: str = Field(min_length=3, max_length=200)
    message: str = Field(min_length=10, max_length=3000)
    proposed_windows: list[ProposedWindow] = Field(min_length=1, max_length=3)
    duration_minutes: int = Field(default=30, ge=10, le=480)
    mode: str = Field(default="in_person", pattern="^(in_person|virtual)$")
    preferred_venue_id: int | None = None

    @field_validator("connect_purpose")
    @classmethod
    def _purpose(cls, v):
        if v not in PURPOSES:
            raise ValueError(f"connect_purpose must be one of {sorted(PURPOSES)}")
        return v


class RequestCreated(BaseModel):
    request_id: int
    reference_code: str
    status: str
    message: str


class RequestPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    request_id: int
    reference_code: str
    subject: str
    message: str
    connect_purpose: str
    meeting_kind: str
    status: str
    duration_minutes: int
    mode: str
    proposed_windows: list
    created_at: datetime


class RequestRespond(BaseModel):
    action: str = Field(pattern="^(accept|decline)$")
    decline_reason: str | None = Field(None, max_length=1000)


class RequestAdmin(RequestPublic):
    requester_id: int
    target_id: int
    requester_name: str | None = None
    target_name: str | None = None
    requester_country: str | None = None
    target_country: str | None = None
    preferred_venue_id: int | None = None
    responded_at: datetime | None = None
    decline_reason: str | None = None


class RequestAdminList(BaseModel):
    items: list[RequestAdmin]
    total: int
    page: int
    size: int
    pages: int


# ---------- Meetings ----------
class MeetingSchedule(BaseModel):
    starts_at: datetime
    ends_at: datetime
    venue_id: int | None = None
    mode: str = Field(default="in_person", pattern="^(in_person|virtual)$")
    meeting_link: str | None = Field(None, max_length=400)
    facilitator_user_id: int | None = None

    @field_validator("ends_at")
    @classmethod
    def _order(cls, v, info):
        s = info.data.get("starts_at")
        if s and v <= s:
            raise ValueError("ends_at must be after starts_at")
        return v


class MeetingUpdate(BaseModel):
    status: str | None = Field(
        None, pattern="^(scheduled|checked_in|completed|no_show|cancelled)$"
    )
    outcome_notes: str | None = Field(None, max_length=3000)
    outcome_rating: int | None = Field(None, ge=1, le=5)
    deal_intent: str | None = Field(None, pattern="^(none|discussing|mou|deal_closed)$")
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    venue_id: int | None = None
    facilitator_user_id: int | None = None


class MeetingPublic(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    meeting_id: int
    reference_code: str
    starts_at: datetime
    ends_at: datetime
    mode: str
    status: str
    meeting_link: str | None = None
    venue_name: str | None = None


class MeetingAdmin(MeetingPublic):
    request_id: int
    venue_id: int | None = None
    requester_name: str | None = None
    target_name: str | None = None
    meeting_kind: str | None = None
    connect_purpose: str | None = None
    subject: str | None = None
    facilitator_name_cached: str | None = None
    approved_by_name_cached: str | None = None
    outcome_notes: str | None = None
    outcome_rating: int | None = None
    deal_intent: str | None = None
    payment_status: str


class MeetingAdminList(BaseModel):
    items: list[MeetingAdmin]
    total: int
    page: int
    size: int
    pages: int


class AvailabilityCheck(BaseModel):
    available: bool
    conflicts: list[dict]


class ConnectStats(BaseModel):
    profiles_pending: int
    profiles_verified: int
    requests_pending: int
    requests_accepted: int
    meetings_upcoming: int
    meetings_completed: int
    meetings_no_show: int
    deals_closed: int
