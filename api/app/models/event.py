from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, Text, BigInteger
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from app.db.apex_base import ApexBase


class Event(ApexBase):
    __tablename__ = "events"

    event_id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)

    # Multilang title / subtitle / description / body
    title_en: Mapped[str] = mapped_column(String(300), nullable=False)
    title_rw: Mapped[str | None] = mapped_column(String(300))
    title_fr: Mapped[str | None] = mapped_column(String(300))

    subtitle_en: Mapped[str | None] = mapped_column(String(500))
    subtitle_rw: Mapped[str | None] = mapped_column(String(500))
    subtitle_fr: Mapped[str | None] = mapped_column(String(500))

    description_en: Mapped[str | None] = mapped_column(Text)
    description_rw: Mapped[str | None] = mapped_column(Text)
    description_fr: Mapped[str | None] = mapped_column(Text)

    body_en: Mapped[str | None] = mapped_column(Text)
    body_rw: Mapped[str | None] = mapped_column(Text)
    body_fr: Mapped[str | None] = mapped_column(Text)

    # Categorization
    event_type: Mapped[str] = mapped_column(String(30), nullable=False, default="other")
    series: Mapped[str | None] = mapped_column(String(50))

    # Timing — REAL column names
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Location — REAL column names
    location_name: Mapped[str | None] = mapped_column(String(300))
    location_address: Mapped[str | None] = mapped_column(String(500))

    # Contact
    contact_email: Mapped[str | None] = mapped_column(String(200))

    # Registration
    registration_url: Mapped[str | None] = mapped_column(String(500))

    # Media
    cover_image_path: Mapped[str | None] = mapped_column(String(500))

    # Lifecycle
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_publicly_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Author
    author_user_id: Mapped[int | None] = mapped_column(BigInteger)
    author_name_cached: Mapped[str | None] = mapped_column(String(200))

    # Metadata & audit
    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
