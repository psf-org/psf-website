from datetime import datetime
from pydantic import BaseModel, Field, field_validator


class GalleryItemPublic(BaseModel):
    item_id: int
    gallery_id: int
    image_path: str
    caption_en: str | None
    caption_rw: str | None
    caption_fr: str | None
    alt_en: str | None
    alt_rw: str | None
    alt_fr: str | None
    display_order: int
    created_at: datetime

    model_config = {"from_attributes": True}


class GalleryItemUpdate(BaseModel):
    caption_en: str | None = Field(None, max_length=500)
    caption_rw: str | None = Field(None, max_length=500)
    caption_fr: str | None = Field(None, max_length=500)
    alt_en: str | None = Field(None, max_length=300)
    alt_rw: str | None = Field(None, max_length=300)
    alt_fr: str | None = Field(None, max_length=300)


class GalleryListItem(BaseModel):
    gallery_id: int
    slug: str
    title_en: str
    title_rw: str | None
    title_fr: str | None
    cover_image_path: str | None
    status: str
    published_at: datetime | None
    is_featured: bool
    item_count: int = 0
    event_id: int | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class GalleryListResponse(BaseModel):
    items: list[GalleryListItem]
    total: int
    page: int
    size: int
    pages: int


class GalleryDetail(BaseModel):
    gallery_id: int
    slug: str
    title_en: str
    title_rw: str | None
    title_fr: str | None
    description_en: str | None
    description_rw: str | None
    description_fr: str | None
    cover_image_path: str | None
    event_id: int | None
    status: str
    published_at: datetime | None
    author_user_id: int
    author_name_cached: str | None
    is_featured: bool
    ai_indexable: bool
    is_public_visible: bool
    created_at: datetime
    updated_at: datetime
    items: list[GalleryItemPublic]

    model_config = {"from_attributes": True}


class GalleryCreate(BaseModel):
    slug: str = Field(min_length=3, max_length=200)
    title_en: str = Field(min_length=3, max_length=300)
    title_rw: str | None = None
    title_fr: str | None = None
    description_en: str | None = None
    description_rw: str | None = None
    description_fr: str | None = None
    event_id: int | None = None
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


class GalleryUpdate(BaseModel):
    slug: str | None = None
    title_en: str | None = None
    title_rw: str | None = None
    title_fr: str | None = None
    description_en: str | None = None
    description_rw: str | None = None
    description_fr: str | None = None
    event_id: int | None = None
    is_featured: bool | None = None
    ai_indexable: bool | None = None
    is_public_visible: bool | None = None


class GalleryStatusUpdate(BaseModel):
    target_status: str

    @field_validator("target_status")
    @classmethod
    def validate_target(cls, v):
        if v not in {"draft", "published", "archived"}:
            raise ValueError("Invalid target status")
        return v


class PublicGalleryCard(BaseModel):
    gallery_id: int
    slug: str
    title_en: str
    description_en: str | None = None
    cover_image_path: str | None = None
    is_featured: bool = False
    item_count: int = 0

    model_config = {"from_attributes": True}


class PublicGalleryList(BaseModel):
    items: list[PublicGalleryCard]
    total: int


class PublicGalleryDetail(BaseModel):
    gallery_id: int
    slug: str
    title_en: str
    description_en: str | None = None
    cover_image_path: str | None = None
    is_featured: bool = False
    items: list[GalleryItemPublic]

    model_config = {"from_attributes": True}
