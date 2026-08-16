from datetime import datetime
from sqlalchemy import String, Integer, Boolean, DateTime, BigInteger
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class SiteAnnouncement(ApexBase):
    __tablename__ = "site_announcements"

    announcement_id: Mapped[int] = mapped_column(primary_key=True)

    announcement_type: Mapped[str] = mapped_column(String(30), nullable=False)
    layout_variant: Mapped[str] = mapped_column(
        String(20), nullable=False, default="compact_3zone"
    )

    title_en: Mapped[str | None] = mapped_column(String(200))
    title_rw: Mapped[str | None] = mapped_column(String(200))
    title_fr: Mapped[str | None] = mapped_column(String(200))
    subtitle_en: Mapped[str | None] = mapped_column(String(200))
    subtitle_rw: Mapped[str | None] = mapped_column(String(200))
    subtitle_fr: Mapped[str | None] = mapped_column(String(200))
    tagline_en: Mapped[str | None] = mapped_column(String(300))
    tagline_rw: Mapped[str | None] = mapped_column(String(300))
    tagline_fr: Mapped[str | None] = mapped_column(String(300))

    countdown_target_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    countdown_label_en: Mapped[str] = mapped_column(
        String(50), nullable=False, default="DAYS LEFT"
    )
    countdown_label_rw: Mapped[str | None] = mapped_column(String(50))
    countdown_label_fr: Mapped[str | None] = mapped_column(String(50))

    background_color: Mapped[str] = mapped_column(
        String(20), nullable=False, default="#1a1a1a"
    )
    text_color: Mapped[str] = mapped_column(
        String(20), nullable=False, default="#ffffff"
    )
    accent_color: Mapped[str | None] = mapped_column(String(20))
    icon_image_path: Mapped[str | None] = mapped_column(String(500))
    background_image_path: Mapped[str | None] = mapped_column(String(500))

    cta_label_en: Mapped[str | None] = mapped_column(String(50))
    cta_label_rw: Mapped[str | None] = mapped_column(String(50))
    cta_label_fr: Mapped[str | None] = mapped_column(String(50))
    cta_url: Mapped[str | None] = mapped_column(String(500))
    cta_open_in_new_tab: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )

    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    requires_super_admin: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    created_by_user_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    created_by_name_cached: Mapped[str | None] = mapped_column(String(300))
    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
