from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, Integer, String, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class SuccessStory(ApexBase):
    __tablename__ = "success_stories"
    story_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    title_en: Mapped[str] = mapped_column(String(200))
    title_rw: Mapped[str | None] = mapped_column(String(200))
    title_fr: Mapped[str | None] = mapped_column(String(200))
    person_name: Mapped[str] = mapped_column(String(150))
    person_role: Mapped[str | None] = mapped_column(String(150))
    organization: Mapped[str] = mapped_column(String(200))
    location: Mapped[str | None] = mapped_column(String(120))
    cluster_code: Mapped[str | None] = mapped_column(String(20))
    quote_en: Mapped[str] = mapped_column(Text)
    quote_rw: Mapped[str | None] = mapped_column(Text)
    quote_fr: Mapped[str | None] = mapped_column(Text)
    story_en: Mapped[str] = mapped_column(Text, default="")
    story_rw: Mapped[str | None] = mapped_column(Text)
    story_fr: Mapped[str | None] = mapped_column(Text)
    impact: Mapped[list] = mapped_column(JSONB, default=list)
    cover_image_path: Mapped[str | None] = mapped_column(String(500))
    person_photo_path: Mapped[str | None] = mapped_column(String(500))
    video_url: Mapped[str | None] = mapped_column(String(300))
    status: Mapped[str] = mapped_column(String(10), default="draft")
    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    view_count: Mapped[int] = mapped_column(Integer, default=0)
    created_by_user_id: Mapped[int | None] = mapped_column(BigInteger)
    created_by_name_cached: Mapped[str | None] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
