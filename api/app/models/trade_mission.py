from datetime import datetime, date
from sqlalchemy import (
    String,
    Integer,
    Boolean,
    DateTime,
    Date,
    Text,
    BigInteger,
    ForeignKey,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.apex_base import ApexBase


class TradeMission(ApexBase):
    __tablename__ = "trade_missions"

    mission_id: Mapped[int] = mapped_column(primary_key=True)
    mission_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)

    title_en: Mapped[str] = mapped_column(String(300), nullable=False)
    title_rw: Mapped[str | None] = mapped_column(String(300))
    title_fr: Mapped[str | None] = mapped_column(String(300))
    summary_en: Mapped[str | None] = mapped_column(Text)
    summary_rw: Mapped[str | None] = mapped_column(Text)
    summary_fr: Mapped[str | None] = mapped_column(Text)
    content_en: Mapped[str | None] = mapped_column(Text)
    content_rw: Mapped[str | None] = mapped_column(Text)
    content_fr: Mapped[str | None] = mapped_column(Text)

    destination_country: Mapped[str] = mapped_column(String(100), nullable=False)
    destination_city: Mapped[str | None] = mapped_column(String(100))
    country_iso2: Mapped[str | None] = mapped_column(String(2))
    country_flag_emoji: Mapped[str | None] = mapped_column(String(8))

    departure_date: Mapped[date] = mapped_column(Date, nullable=False)
    return_date: Mapped[date] = mapped_column(Date, nullable=False)
    registration_deadline: Mapped[date | None] = mapped_column(Date)

    max_participants: Mapped[int | None] = mapped_column(Integer)
    current_participants: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )
    lead_organizer_user_id: Mapped[int | None] = mapped_column(BigInteger)
    lead_organizer_name_cached: Mapped[str | None] = mapped_column(String(200))
    lead_organizer_email_cached: Mapped[str | None] = mapped_column(String(200))

    target_industries: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    target_cluster_codes: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=list
    )

    cover_image_path: Mapped[str | None] = mapped_column(String(500))
    gallery_images: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)

    registration_url: Mapped[str | None] = mapped_column(String(500))

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    visibility: Mapped[str] = mapped_column(String(10), nullable=False, default="hidden")
    share_token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )

    created_by_user_id: Mapped[int | None] = mapped_column(BigInteger)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )

    registrations: Mapped[list["TradeMissionRegistration"]] = relationship(
        back_populates="mission", cascade="all, delete-orphan"
    )


class TradeMissionRegistration(ApexBase):
    __tablename__ = "trade_mission_registrations"

    registration_id: Mapped[int] = mapped_column(primary_key=True)
    mission_id: Mapped[int] = mapped_column(
        ForeignKey("trade_missions.mission_id", ondelete="CASCADE"), nullable=False
    )

    registrant_name: Mapped[str] = mapped_column(String(200), nullable=False)
    registrant_email: Mapped[str] = mapped_column(String(200), nullable=False)
    registrant_phone: Mapped[str | None] = mapped_column(String(50))
    company_name: Mapped[str | None] = mapped_column(String(200))
    job_title: Mapped[str | None] = mapped_column(String(150))
    industry: Mapped[str | None] = mapped_column(String(100))
    is_psf_member: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    psf_member_id: Mapped[str | None] = mapped_column(String(100))
    cluster_code: Mapped[str | None] = mapped_column(String(20))

    objectives: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    answers: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)

    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="interested"
    )
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    source: Mapped[str] = mapped_column(String(50), nullable=False, default="website")
    ip_address: Mapped[str | None] = mapped_column(String(45))
    user_agent: Mapped[str | None] = mapped_column(Text)

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )

    mission: Mapped["TradeMission"] = relationship(back_populates="registrations")
