from datetime import datetime

from sqlalchemy import String, Integer, Boolean, DateTime, Text, BigInteger
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class Event(ApexBase):
    __tablename__ = "events"

    event_id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)

    title_en: Mapped[str] = mapped_column(String(300), nullable=False)
    title_rw: Mapped[str | None] = mapped_column(String(300))
    title_fr: Mapped[str | None] = mapped_column(String(300))

    description_en: Mapped[str | None] = mapped_column(Text)
    description_rw: Mapped[str | None] = mapped_column(Text)
    description_fr: Mapped[str | None] = mapped_column(Text)

    # Location: single field, NOT multilang (venues have one canonical name)
    location_name: Mapped[str | None] = mapped_column(String(300))
    location_address: Mapped[str | None] = mapped_column(String(500))

    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    is_all_day: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    cover_image_path: Mapped[str | None] = mapped_column(String(500))
    cover_image_alt_en: Mapped[str | None] = mapped_column(String(300))

    registration_required: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    registration_url: Mapped[str | None] = mapped_column(String(500))
    attendee_capacity: Mapped[int | None] = mapped_column(Integer)

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    author_user_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    author_name_cached: Mapped[str | None] = mapped_column(String(300))

    view_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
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
