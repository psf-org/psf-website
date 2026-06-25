from datetime import datetime, date

from sqlalchemy import String, Integer, Boolean, DateTime, Date, Text, BigInteger
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class Newsletter(ApexBase):
    __tablename__ = "newsletters"

    newsletter_id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)

    title_en: Mapped[str] = mapped_column(String(300), nullable=False)
    title_rw: Mapped[str | None] = mapped_column(String(300))
    title_fr: Mapped[str | None] = mapped_column(String(300))

    description_en: Mapped[str | None] = mapped_column(Text)
    description_rw: Mapped[str | None] = mapped_column(Text)
    description_fr: Mapped[str | None] = mapped_column(Text)

    pdf_path: Mapped[str] = mapped_column(String(500), nullable=False)
    pdf_size_bytes: Mapped[int | None] = mapped_column(BigInteger)
    thumbnail_path: Mapped[str | None] = mapped_column(String(500))

    publication_month: Mapped[date] = mapped_column(Date, nullable=False)

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    author_user_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    author_name_cached: Mapped[str | None] = mapped_column(String(300))

    download_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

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
