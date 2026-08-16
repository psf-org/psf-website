from datetime import datetime

from sqlalchemy import String, Integer, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class Article(ApexBase):
    __tablename__ = "articles"

    article_id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), nullable=False, unique=True)

    # Multilang title
    title_en: Mapped[str] = mapped_column(String(300), nullable=False)
    title_rw: Mapped[str | None] = mapped_column(String(300))
    title_fr: Mapped[str | None] = mapped_column(String(300))

    # Multilang excerpt
    excerpt_en: Mapped[str | None] = mapped_column(String(500))
    excerpt_rw: Mapped[str | None] = mapped_column(String(500))
    excerpt_fr: Mapped[str | None] = mapped_column(String(500))

    # Multilang body
    body_en: Mapped[str] = mapped_column(Text, nullable=False)
    body_rw: Mapped[str | None] = mapped_column(Text)
    body_fr: Mapped[str | None] = mapped_column(Text)

    # Media
    featured_image_path: Mapped[str | None] = mapped_column(String(500))
    featured_image_alt_en: Mapped[str | None] = mapped_column(String(300))
    featured_image_alt_rw: Mapped[str | None] = mapped_column(String(300))
    featured_image_alt_fr: Mapped[str | None] = mapped_column(String(300))

    # Publishing workflow
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Authorship (cross-DB)
    author_user_id: Mapped[int] = mapped_column(Integer, nullable=False)
    author_name_cached: Mapped[str | None] = mapped_column(String(300))

    # Taxonomy
    category_id: Mapped[int | None] = mapped_column(
        ForeignKey("article_categories.category_id", ondelete="SET NULL")
    )
    tags: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)

    # SEO
    seo_title_en: Mapped[str | None] = mapped_column(String(300))
    seo_description_en: Mapped[str | None] = mapped_column(String(500))
    seo_title_rw: Mapped[str | None] = mapped_column(String(300))
    seo_description_rw: Mapped[str | None] = mapped_column(String(500))
    seo_title_fr: Mapped[str | None] = mapped_column(String(300))
    seo_description_fr: Mapped[str | None] = mapped_column(String(500))

    # Discoverability flags
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    ai_indexable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_public_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )

    # Telemetry
    view_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # Generic
    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
