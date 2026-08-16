from datetime import datetime

from sqlalchemy import String, Integer, Boolean, DateTime, Text, BigInteger, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class Gallery(ApexBase):
    __tablename__ = "galleries"

    gallery_id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)

    title_en: Mapped[str] = mapped_column(String(300), nullable=False)
    title_rw: Mapped[str | None] = mapped_column(String(300))
    title_fr: Mapped[str | None] = mapped_column(String(300))

    description_en: Mapped[str | None] = mapped_column(Text)
    description_rw: Mapped[str | None] = mapped_column(Text)
    description_fr: Mapped[str | None] = mapped_column(Text)

    cover_image_path: Mapped[str | None] = mapped_column(String(500))
    event_id: Mapped[int | None] = mapped_column(
        ForeignKey("events.event_id", ondelete="SET NULL")
    )

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    author_user_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    author_name_cached: Mapped[str | None] = mapped_column(String(300))

    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    ai_indexable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    is_public_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class GalleryItem(ApexBase):
    __tablename__ = "gallery_items"

    item_id: Mapped[int] = mapped_column(primary_key=True)
    gallery_id: Mapped[int] = mapped_column(
        ForeignKey("galleries.gallery_id", ondelete="CASCADE"),
        nullable=False,
    )

    image_path: Mapped[str] = mapped_column(String(500), nullable=False)
    caption_en: Mapped[str | None] = mapped_column(String(500))
    caption_rw: Mapped[str | None] = mapped_column(String(500))
    caption_fr: Mapped[str | None] = mapped_column(String(500))
    alt_en: Mapped[str | None] = mapped_column(String(300))
    alt_rw: Mapped[str | None] = mapped_column(String(300))
    alt_fr: Mapped[str | None] = mapped_column(String(300))

    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
