from datetime import datetime
from pydantic import BaseModel, Field, field_validator


VALID_CATEGORIES = {
    "platinum",
    "gold",
    "silver",
    "bronze",
    "media",
    "institutional",
    "standard",
}


class PartnerListItem(BaseModel):
    partner_id: int
    slug: str
    name: str
    logo_path: str | None
    website_url: str | None
    category: str
    display_order: int
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PartnerListResponse(BaseModel):
    items: list[PartnerListItem]
    total: int


class PartnerDetail(PartnerListItem):
    description_en: str | None
    description_rw: str | None
    description_fr: str | None


class PartnerUpdate(BaseModel):
    slug: str | None = None
    name: str | None = Field(None, max_length=300)
    description_en: str | None = None
    description_rw: str | None = None
    description_fr: str | None = None
    website_url: str | None = Field(None, max_length=500)
    category: str | None = None
    display_order: int | None = None
    is_active: bool | None = None

    @field_validator("category")
    @classmethod
    def validate_category(cls, v):
        if v is None:
            return v
        if v not in VALID_CATEGORIES:
            raise ValueError(
                f"category must be one of: {', '.join(sorted(VALID_CATEGORIES))}"
            )
        return v
