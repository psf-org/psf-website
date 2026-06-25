from datetime import datetime
from pydantic import BaseModel, Field, field_validator


class EventListItem(BaseModel):
    event_id: int
    slug: str
    title_en: str
    title_rw: str | None
    title_fr: str | None
    starts_at: datetime
    ends_at: datetime | None
    is_all_day: bool
    location_name: str | None
    cover_image_path: str | None
    status: str
    published_at: datetime | None
    is_featured: bool
    registration_required: bool
    view_count: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class EventListResponse(BaseModel):
    items: list[EventListItem]
    total: int
    page: int
    size: int
    pages: int


class EventDetail(EventListItem):
    description_en: str | None
    description_rw: str | None
    description_fr: str | None
    location_address: str | None
    cover_image_alt_en: str | None
    registration_url: str | None
    attendee_capacity: int | None
    author_user_id: int
    author_name_cached: str | None
    ai_indexable: bool
    is_public_visible: bool


class EventCreate(BaseModel):
    slug: str = Field(min_length=3, max_length=200)
    title_en: str = Field(min_length=3, max_length=300)
    title_rw: str | None = Field(None, max_length=300)
    title_fr: str | None = Field(None, max_length=300)
    description_en: str | None = None
    description_rw: str | None = None
    description_fr: str | None = None
    location_name: str | None = Field(None, max_length=300)
    location_address: str | None = Field(None, max_length=500)
    starts_at: datetime
    ends_at: datetime | None = None
    is_all_day: bool = False
    registration_required: bool = False
    registration_url: str | None = Field(None, max_length=500)
    attendee_capacity: int | None = None
    is_featured: bool = False
    ai_indexable: bool = True
    is_public_visible: bool = True

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v):
        import re

        if not re.match(r"^[a-z0-9-]+$", v):
            raise ValueError("Slug: lowercase letters, digits, and hyphens only")
        return v


class EventUpdate(BaseModel):
    slug: str | None = Field(None, min_length=3, max_length=200)
    title_en: str | None = Field(None, min_length=3, max_length=300)
    title_rw: str | None = None
    title_fr: str | None = None
    description_en: str | None = None
    description_rw: str | None = None
    description_fr: str | None = None
    location_name: str | None = None
    location_address: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_all_day: bool | None = None
    registration_required: bool | None = None
    registration_url: str | None = None
    attendee_capacity: int | None = None
    cover_image_alt_en: str | None = None
    is_featured: bool | None = None
    ai_indexable: bool | None = None
    is_public_visible: bool | None = None


class EventStatusUpdate(BaseModel):
    target_status: str

    @field_validator("target_status")
    @classmethod
    def validate_target(cls, v):
        if v not in {"draft", "review", "published", "archived"}:
            raise ValueError("Invalid target status")
        return v
