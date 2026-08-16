from datetime import datetime

from sqlalchemy import String, Integer, Boolean, DateTime, BigInteger
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class Banner(ApexBase):
    __tablename__ = "banners"

    banner_id: Mapped[int] = mapped_column(primary_key=True)

    title_en: Mapped[str | None] = mapped_column(String(300))
    title_rw: Mapped[str | None] = mapped_column(String(300))
    title_fr: Mapped[str | None] = mapped_column(String(300))
    subtitle_en: Mapped[str | None] = mapped_column(String(500))
    subtitle_rw: Mapped[str | None] = mapped_column(String(500))
    subtitle_fr: Mapped[str | None] = mapped_column(String(500))

    image_path: Mapped[str] = mapped_column(String(500), nullable=False)
    image_alt_en: Mapped[str | None] = mapped_column(String(300))
    image_alt_rw: Mapped[str | None] = mapped_column(String(300))
    image_alt_fr: Mapped[str | None] = mapped_column(String(300))

    link_url: Mapped[str | None] = mapped_column(String(500))
    link_label_en: Mapped[str | None] = mapped_column(String(100))
    link_label_rw: Mapped[str | None] = mapped_column(String(100))
    link_label_fr: Mapped[str | None] = mapped_column(String(100))

    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    placement: Mapped[str] = mapped_column(
        String(40), nullable=False, default="homepage_hero"
    )

    starts_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
