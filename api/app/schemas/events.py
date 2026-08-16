from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


# ==========================================================
# Admin schemas (used by /content/events endpoints)
# ==========================================================


class EventListItem(BaseModel):
    """Admin list card"""

    model_config = ConfigDict(from_attributes=True)

    event_id: int
    slug: str
    title_en: str
    subtitle_en: str | None = None
    event_type: str
    series: str | None = None
    starts_at: datetime
    ends_at: datetime | None = None
    location_name: str | None = None
    status: str
    is_featured: bool = False
    is_publicly_visible: bool = True
    cover_image_path: str | None = None
    author_name_cached: str | None = None
    published_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class EventListResponse(BaseModel):
    items: list[EventListItem] = Field(default_factory=list)
    total: int = 0
    page: int = 1
    size: int = 20
    pages: int = 0


class EventDetail(BaseModel):
    """Admin full detail"""

    model_config = ConfigDict(from_attributes=True)

    event_id: int
    slug: str
    title_en: str
    title_rw: str | None = None
    title_fr: str | None = None
    subtitle_en: str | None = None
    subtitle_rw: str | None = None
    subtitle_fr: str | None = None
    description_en: str | None = None
    description_rw: str | None = None
    description_fr: str | None = None
    body_en: str | None = None
    body_rw: str | None = None
    body_fr: str | None = None
    event_type: str
    series: str | None = None
    starts_at: datetime
    ends_at: datetime | None = None
    location_name: str | None = None
    location_address: str | None = None
    contact_email: str | None = None
    registration_url: str | None = None
    cover_image_path: str | None = None
    status: str
    is_featured: bool
    is_publicly_visible: bool
    published_at: datetime | None = None
    author_user_id: int | None = None
    author_name_cached: str | None = None
    created_at: datetime
    updated_at: datetime


class EventCreate(BaseModel):
    slug: str = Field(min_length=2, max_length=200)
    title_en: str = Field(min_length=2, max_length=300)
    title_rw: str | None = None
    title_fr: str | None = None
    subtitle_en: str | None = None
    subtitle_rw: str | None = None
    subtitle_fr: str | None = None
    description_en: str | None = None
    description_rw: str | None = None
    description_fr: str | None = None
    body_en: str | None = None
    body_rw: str | None = None
    body_fr: str | None = None
    event_type: str = Field(
        default="other",
        pattern="^(exhibition|ritf_expo|gbf|conference|workshop|webinar|trade_mission|ceremony|other)$",
    )
    series: str | None = None
    starts_at: datetime
    ends_at: datetime | None = None
    location_name: str | None = None
    location_address: str | None = None
    contact_email: str | None = None
    registration_url: str | None = None
    cover_image_path: str | None = None
    is_featured: bool = False
    is_publicly_visible: bool = True


class EventUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    title_en: str | None = None
    title_rw: str | None = None
    title_fr: str | None = None
    subtitle_en: str | None = None
    description_en: str | None = None
    body_en: str | None = None
    event_type: str | None = None
    series: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    location_name: str | None = None
    location_address: str | None = None
    contact_email: str | None = None
    registration_url: str | None = None
    is_featured: bool | None = None
    is_publicly_visible: bool | None = None


class EventStatusUpdate(BaseModel):
    target_status: str = Field(pattern="^(draft|published|archived)$")


# ==========================================================
# Public schemas (used by /public/events endpoints)
# ==========================================================


class PublicEventSummary(BaseModel):
    """Card view for the public site. Aliases starts_at→start_at,
    ends_at→end_at, location_name→venue so the frontend from Doc 11
    works without changes."""

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    event_id: int
    slug: str
    title_en: str
    subtitle_en: str | None = None
    event_type: str
    series: str | None = None
    start_at: datetime = Field(validation_alias="starts_at")
    end_at: datetime | None = Field(default=None, validation_alias="ends_at")
    venue: str | None = Field(default=None, validation_alias="location_name")
    location_summary: str | None = None
    contact_email: str | None = None
    cover_image_path: str | None = None
    registration_url: str | None = None
    is_featured: bool = False


class PublicEventDetail(PublicEventSummary):
    """Detail view for the public site"""

    description_en: str | None = None
    body_en: str | None = None
    venue_address: str | None = Field(default=None, validation_alias="location_address")


class PublicEventsResponse(BaseModel):
    items: list[PublicEventSummary] = Field(default_factory=list)
    total: int = 0
