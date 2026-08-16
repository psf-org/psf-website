from datetime import datetime
from pydantic import BaseModel, Field


class BannerListItem(BaseModel):
    banner_id: int
    title_en: str | None
    subtitle_en: str | None
    image_path: str
    link_url: str | None
    display_order: int
    is_active: bool
    placement: str = "homepage_hero"
    starts_at: datetime | None
    ends_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class BannerListResponse(BaseModel):
    items: list[BannerListItem]
    total: int


class BannerDetail(BannerListItem):
    title_rw: str | None
    title_fr: str | None
    subtitle_rw: str | None
    subtitle_fr: str | None
    image_alt_en: str | None
    image_alt_rw: str | None
    image_alt_fr: str | None
    link_label_en: str | None
    link_label_rw: str | None
    link_label_fr: str | None


class BannerUpdate(BaseModel):
    title_en: str | None = Field(None, max_length=300)
    title_rw: str | None = Field(None, max_length=300)
    title_fr: str | None = Field(None, max_length=300)
    subtitle_en: str | None = Field(None, max_length=500)
    subtitle_rw: str | None = Field(None, max_length=500)
    subtitle_fr: str | None = Field(None, max_length=500)
    image_alt_en: str | None = Field(None, max_length=300)
    image_alt_rw: str | None = Field(None, max_length=300)
    image_alt_fr: str | None = Field(None, max_length=300)
    link_url: str | None = Field(None, max_length=500)
    link_label_en: str | None = Field(None, max_length=100)
    link_label_rw: str | None = Field(None, max_length=100)
    link_label_fr: str | None = Field(None, max_length=100)
    display_order: int | None = None
    is_active: bool | None = None
    placement: str | None = Field(None, max_length=40)
    starts_at: datetime | None = None
    ends_at: datetime | None = None


class BannerReorderRequest(BaseModel):
    direction: str  # "up" or "down"


# ---- Public (consumed by web-apex Hero carousel) ----


class PublicBanner(BaseModel):
    banner_id: int
    title_en: str | None = None
    subtitle_en: str | None = None
    image_path: str
    image_alt_en: str | None = None
    link_url: str | None = None
    link_label_en: str | None = None
    display_order: int

    model_config = {"from_attributes": True}


class PublicBannersResponse(BaseModel):
    items: list[PublicBanner]
    total: int
