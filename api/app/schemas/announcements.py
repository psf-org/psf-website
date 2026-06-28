from datetime import datetime
from pydantic import BaseModel, Field, field_validator, model_validator


VALID_TYPES = {"commemoration", "membership", "expo", "custom"}
VALID_LAYOUTS = {"compact_3zone", "marquee_headline"}
VALID_STATUSES = {"draft", "published", "hidden", "archived"}


# -------- ADMIN list / detail --------


class AnnouncementListItem(BaseModel):
    announcement_id: int
    announcement_type: str
    layout_variant: str
    title_en: str | None
    subtitle_en: str | None
    countdown_target_at: datetime | None
    background_color: str
    icon_image_path: str | None
    starts_at: datetime
    ends_at: datetime
    status: str
    requires_super_admin: bool
    display_order: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AnnouncementListResponse(BaseModel):
    items_active: list[
        AnnouncementListItem
    ]  # status=published AND now between starts/ends
    items_scheduled: list[AnnouncementListItem]  # status=published AND starts_at > now
    items_draft: list[AnnouncementListItem]
    items_hidden: list[AnnouncementListItem]
    items_archived: list[AnnouncementListItem]
    total: int


class AnnouncementDetail(BaseModel):
    announcement_id: int
    announcement_type: str
    layout_variant: str
    title_en: str | None
    title_rw: str | None
    title_fr: str | None
    subtitle_en: str | None
    subtitle_rw: str | None
    subtitle_fr: str | None
    tagline_en: str | None
    tagline_rw: str | None
    tagline_fr: str | None
    countdown_target_at: datetime | None
    countdown_label_en: str
    countdown_label_rw: str | None
    countdown_label_fr: str | None
    background_color: str
    text_color: str
    accent_color: str | None
    icon_image_path: str | None
    background_image_path: str | None
    cta_label_en: str | None
    cta_label_rw: str | None
    cta_label_fr: str | None
    cta_url: str | None
    cta_open_in_new_tab: bool
    starts_at: datetime
    ends_at: datetime
    status: str
    requires_super_admin: bool
    display_order: int
    created_by_user_id: int
    created_by_name_cached: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# -------- ADMIN write --------


class AnnouncementCreate(BaseModel):
    announcement_type: str
    layout_variant: str = "compact_3zone"

    title_en: str | None = Field(None, max_length=200)
    title_rw: str | None = Field(None, max_length=200)
    title_fr: str | None = Field(None, max_length=200)
    subtitle_en: str | None = Field(None, max_length=200)
    subtitle_rw: str | None = Field(None, max_length=200)
    subtitle_fr: str | None = Field(None, max_length=200)
    tagline_en: str | None = Field(None, max_length=300)
    tagline_rw: str | None = Field(None, max_length=300)
    tagline_fr: str | None = Field(None, max_length=300)

    countdown_target_at: datetime | None = None
    countdown_label_en: str = Field(default="DAYS LEFT", max_length=50)
    countdown_label_rw: str | None = Field(None, max_length=50)
    countdown_label_fr: str | None = Field(None, max_length=50)

    background_color: str = Field(default="#1a1a1a", max_length=20)
    text_color: str = Field(default="#ffffff", max_length=20)
    accent_color: str | None = Field(None, max_length=20)

    cta_label_en: str | None = Field(None, max_length=50)
    cta_label_rw: str | None = Field(None, max_length=50)
    cta_label_fr: str | None = Field(None, max_length=50)
    cta_url: str | None = Field(None, max_length=500)
    cta_open_in_new_tab: bool = False

    starts_at: datetime
    ends_at: datetime

    requires_super_admin: bool = False
    display_order: int = 0

    @field_validator("announcement_type")
    @classmethod
    def vt(cls, v):
        if v not in VALID_TYPES:
            raise ValueError(f"announcement_type must be one of: {sorted(VALID_TYPES)}")
        return v

    @field_validator("layout_variant")
    @classmethod
    def vl(cls, v):
        if v not in VALID_LAYOUTS:
            raise ValueError(f"layout_variant must be one of: {sorted(VALID_LAYOUTS)}")
        return v

    @model_validator(mode="after")
    def window(self):
        if self.ends_at <= self.starts_at:
            raise ValueError("ends_at must be after starts_at")
        return self


class AnnouncementUpdate(BaseModel):
    layout_variant: str | None = None
    title_en: str | None = None
    title_rw: str | None = None
    title_fr: str | None = None
    subtitle_en: str | None = None
    subtitle_rw: str | None = None
    subtitle_fr: str | None = None
    tagline_en: str | None = None
    tagline_rw: str | None = None
    tagline_fr: str | None = None
    countdown_target_at: datetime | None = None
    countdown_label_en: str | None = None
    countdown_label_rw: str | None = None
    countdown_label_fr: str | None = None
    background_color: str | None = None
    text_color: str | None = None
    accent_color: str | None = None
    cta_label_en: str | None = None
    cta_label_rw: str | None = None
    cta_label_fr: str | None = None
    cta_url: str | None = None
    cta_open_in_new_tab: bool | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    requires_super_admin: bool | None = None
    display_order: int | None = None

    @field_validator("layout_variant")
    @classmethod
    def vl(cls, v):
        if v is None:
            return v
        if v not in VALID_LAYOUTS:
            raise ValueError(f"layout_variant must be one of: {sorted(VALID_LAYOUTS)}")
        return v


class AnnouncementStatusUpdate(BaseModel):
    target_status: str

    @field_validator("target_status")
    @classmethod
    def vs(cls, v):
        if v not in VALID_STATUSES:
            raise ValueError(f"target_status must be one of: {sorted(VALID_STATUSES)}")
        return v


# -------- PUBLIC (no auth) --------


class PublicAnnouncement(BaseModel):
    """What the public site sees on every page load via /api/v1/public/announcements/active."""

    announcement_id: int
    announcement_type: str
    layout_variant: str
    title_en: str | None
    title_rw: str | None
    title_fr: str | None
    subtitle_en: str | None
    subtitle_rw: str | None
    subtitle_fr: str | None
    tagline_en: str | None
    tagline_rw: str | None
    tagline_fr: str | None
    countdown_target_at: datetime | None
    countdown_label_en: str
    countdown_label_rw: str | None
    countdown_label_fr: str | None
    background_color: str
    text_color: str
    accent_color: str | None
    icon_image_path: str | None
    background_image_path: str | None
    cta_label_en: str | None
    cta_label_rw: str | None
    cta_label_fr: str | None
    cta_url: str | None
    cta_open_in_new_tab: bool

    model_config = {"from_attributes": True}
