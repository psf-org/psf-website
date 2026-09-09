from datetime import datetime
from pydantic import BaseModel, Field, field_validator


class ArticleCategoryPublic(BaseModel):
    category_id: int
    slug: str
    name_en: str
    name_rw: str | None = None
    name_fr: str | None = None
    description_en: str | None = None
    display_order: int
    is_active: bool

    model_config = {"from_attributes": True}


class ArticleListItem(BaseModel):
    article_id: int
    slug: str
    title_en: str
    title_rw: str | None
    title_fr: str | None
    status: str
    published_at: datetime | None
    category_id: int | None
    category_name_en: str | None = None
    author_user_id: int
    author_name_cached: str | None
    is_featured: bool
    view_count: int
    tags: list
    featured_image_path: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ArticleListResponse(BaseModel):
    items: list[ArticleListItem]
    total: int
    page: int
    size: int
    pages: int


class RelatedArticle(BaseModel):
    slug: str
    title_en: str
    featured_image_path: str | None = None
    published_at: str | None = None


class ArticleDetail(BaseModel):
    article_id: int
    slug: str

    title_en: str
    title_rw: str | None
    title_fr: str | None

    excerpt_en: str | None
    excerpt_rw: str | None
    excerpt_fr: str | None

    body_en: str
    body_rw: str | None
    body_fr: str | None

    featured_image_path: str | None
    featured_image_alt_en: str | None
    featured_image_alt_rw: str | None
    featured_image_alt_fr: str | None

    status: str
    published_at: datetime | None

    author_user_id: int
    author_name_cached: str | None

    category_id: int | None
    tags: list

    seo_title_en: str | None
    seo_description_en: str | None
    seo_title_rw: str | None
    seo_description_rw: str | None
    seo_title_fr: str | None
    seo_description_fr: str | None

    is_featured: bool
    ai_indexable: bool
    is_public_visible: bool

    view_count: int

    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    # For related articles
    related: list[RelatedArticle] = Field(default_factory=list)
    category_label: str | None = None


class ArticleCreate(BaseModel):
    slug: str = Field(min_length=3, max_length=200)

    title_en: str = Field(min_length=3, max_length=300)
    title_rw: str | None = Field(None, max_length=300)
    title_fr: str | None = Field(None, max_length=300)

    excerpt_en: str | None = Field(None, max_length=500)
    excerpt_rw: str | None = Field(None, max_length=500)
    excerpt_fr: str | None = Field(None, max_length=500)

    body_en: str = Field(min_length=10)
    body_rw: str | None = None
    body_fr: str | None = None

    category_id: int | None = None
    tags: list[str] = Field(default_factory=list)

    seo_title_en: str | None = Field(None, max_length=300)
    seo_description_en: str | None = Field(None, max_length=500)
    seo_title_rw: str | None = Field(None, max_length=300)
    seo_description_rw: str | None = Field(None, max_length=500)
    seo_title_fr: str | None = Field(None, max_length=300)
    seo_description_fr: str | None = Field(None, max_length=500)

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

    @field_validator("tags")
    @classmethod
    def validate_tags(cls, v):
        if not isinstance(v, list):
            raise ValueError("tags must be an array")
        return [str(t).strip().lower() for t in v if str(t).strip()]


class ArticleUpdate(BaseModel):
    slug: str | None = Field(None, min_length=3, max_length=200)

    title_en: str | None = Field(None, min_length=3, max_length=300)
    title_rw: str | None = Field(None, max_length=300)
    title_fr: str | None = Field(None, max_length=300)

    excerpt_en: str | None = Field(None, max_length=500)
    excerpt_rw: str | None = Field(None, max_length=500)
    excerpt_fr: str | None = Field(None, max_length=500)

    body_en: str | None = None
    body_rw: str | None = None
    body_fr: str | None = None

    category_id: int | None = None
    tags: list[str] | None = None

    seo_title_en: str | None = Field(None, max_length=300)
    seo_description_en: str | None = Field(None, max_length=500)
    seo_title_rw: str | None = Field(None, max_length=300)
    seo_description_rw: str | None = Field(None, max_length=500)
    seo_title_fr: str | None = Field(None, max_length=300)
    seo_description_fr: str | None = Field(None, max_length=500)

    is_featured: bool | None = None
    ai_indexable: bool | None = None
    is_public_visible: bool | None = None

    @field_validator("slug")
    @classmethod
    def validate_slug(cls, v):
        if v is None:
            return v
        import re

        if not re.match(r"^[a-z0-9-]+$", v):
            raise ValueError("Slug: lowercase letters, digits, and hyphens only")
        return v


class ArticleStatusUpdate(BaseModel):
    target_status: str

    @field_validator("target_status")
    @classmethod
    def validate_target(cls, v):
        if v not in {"draft", "review", "published", "archived"}:
            raise ValueError("Invalid target status")
        return v
