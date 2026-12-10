from datetime import date, datetime
from pydantic import BaseModel, Field, field_validator
class NewsletterListItem(BaseModel):
 newsletter_id: int
 slug: str
 title_en: str
 title_rw: str | None
 title_fr: str | None
 publication_month: date
 status: str
 published_at: datetime | None
 pdf_path: str
 thumbnail_path: str | None
 author_name_cached: str | None
 is_featured: bool
 download_count: int
 created_at: datetime
 updated_at: datetime
 model_config = {"from_attributes": True}
class NewsletterListResponse(BaseModel):
 items: list[NewsletterListItem]
 total: int
 page: int
 size: int
 pages: int
class NewsletterDetail(NewsletterListItem):
 description_en: str | None
 description_rw: str | None
 description_fr: str | None
 pdf_size_bytes: int | None
 ai_indexable: bool
 is_public_visible: bool
class NewsletterCreate(BaseModel):
 slug: str = Field(min_length=3, max_length=200)
 title_en: str = Field(min_length=3, max_length=300)
 title_rw: str | None = Field(None, max_length=300)
 title_fr: str | None = Field(None, max_length=300)
 description_en: str | None = None
 description_rw: str | None = None
 description_fr: str | None = None
 publication_month: date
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
class NewsletterUpdate(BaseModel):
 slug: str | None = Field(None, min_length=3, max_length=200)
 title_en: str | None = Field(None, min_length=3, max_length=300)
 title_rw: str | None = None
 title_fr: str | None = None
 description_en: str | None = None
 description_rw: str | None = None
 description_fr: str | None = None
 publication_month: date | None = None
 is_featured: bool | None = None
 ai_indexable: bool | None = None
 is_public_visible: bool | None = None
 published_at: datetime | None = None   # GUIDE-029: real date for back issues (IT super admin only)
 @field_validator("publication_month", mode="before")
 @classmethod
 def _month_only(cls, v):           # GUIDE-029: the month picker sends YYYY-MM
  if isinstance(v, str) and len(v.strip()) == 7:
   return v.strip() + "-01"
  return v
class NewsletterStatusUpdate(BaseModel):
 target_status: str
 @field_validator("target_status")
 @classmethod
 def validate_target(cls, v):
  if v not in {"draft", "published", "archived"}:
   raise ValueError("Invalid target status")
  return v
class NewsletterPdfUploadResponse(BaseModel):
 pdf_path: str
 pdf_size_bytes: int
