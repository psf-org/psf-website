from datetime import datetime, time as dtime
from decimal import Decimal

from sqlalchemy import (
    String,
    Text,
    Boolean,
    Integer,
    BigInteger,
    SmallInteger,
    DateTime,
    Time,
    Numeric,
    ForeignKey,
    JSON,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class BcSector(ApexBase):
    __tablename__ = "bc_sectors"

    sector_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    slug: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    name_en: Mapped[str] = mapped_column(String(120), nullable=False)
    name_rw: Mapped[str | None] = mapped_column(String(120))
    name_fr: Mapped[str | None] = mapped_column(String(120))
    cluster: Mapped[str] = mapped_column(
        String(30), nullable=False, default="unassigned"
    )
    icon: Mapped[str | None] = mapped_column(String(40))
    description_en: Mapped[str | None] = mapped_column(Text)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class BcProfile(ApexBase):
    __tablename__ = "bc_profiles"

    profile_id: Mapped[int] = mapped_column(
        BigInteger, primary_key=True, autoincrement=True
    )
    slug: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)

    display_name: Mapped[str] = mapped_column(String(300), nullable=False)
    legal_name: Mapped[str | None] = mapped_column(String(300))
    profile_type: Mapped[str] = mapped_column(
        String(20), nullable=False, default="company"
    )
    tagline: Mapped[str | None] = mapped_column(String(300))
    about_en: Mapped[str | None] = mapped_column(Text)
    about_rw: Mapped[str | None] = mapped_column(Text)
    about_fr: Mapped[str | None] = mapped_column(Text)
    logo_path: Mapped[str | None] = mapped_column(String(500))
    cover_image_path: Mapped[str | None] = mapped_column(String(500))
    year_founded: Mapped[int | None] = mapped_column(Integer)
    employee_band: Mapped[str | None] = mapped_column(String(20))

    sector_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("bc_sectors.sector_id", ondelete="SET NULL")
    )
    cluster: Mapped[str] = mapped_column(
        String(30), nullable=False, default="unassigned"
    )
    tags: Mapped[list] = mapped_column(JSON, nullable=False, default=list)

    offers_en: Mapped[str | None] = mapped_column(Text)
    seeks_en: Mapped[str | None] = mapped_column(Text)
    interests: Mapped[list] = mapped_column(JSON, nullable=False, default=list)

    country: Mapped[str] = mapped_column(String(100), nullable=False, default="Rwanda")
    province_state: Mapped[str | None] = mapped_column(String(120))
    city: Mapped[str | None] = mapped_column(String(120))
    address_line: Mapped[str | None] = mapped_column(String(300))
    latitude: Mapped[float | None] = mapped_column(Numeric(10, 7))
    longitude: Mapped[float | None] = mapped_column(Numeric(10, 7))

    website: Mapped[str | None] = mapped_column(String(300))
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    whatsapp: Mapped[str | None] = mapped_column(String(30))
    email: Mapped[str | None] = mapped_column(String(300))
    socials: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)

    contact_name: Mapped[str] = mapped_column(String(200), nullable=False)
    contact_position: Mapped[str | None] = mapped_column(String(150))
    preferred_language: Mapped[str] = mapped_column(
        String(5), nullable=False, default="en"
    )

    is_psf_member: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    membership_no: Mapped[str | None] = mapped_column(String(50))
    tin: Mapped[str | None] = mapped_column(String(30))

    source: Mapped[str] = mapped_column(
        String(20), nullable=False, default="self_registered"
    )
    external_ref: Mapped[str | None] = mapped_column(String(100))
    is_exhibitor: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    expo_edition: Mapped[str | None] = mapped_column(String(40))
    stand_no: Mapped[str | None] = mapped_column(String(30))

    manage_token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    is_public_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    open_to_requests: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True
    )
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    verified_by_user_id: Mapped[int | None] = mapped_column(Integer)
    verified_by_name_cached: Mapped[str | None] = mapped_column(String(200))

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSON, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class BcProfilePhoto(ApexBase):
    __tablename__ = "bc_profile_photos"

    photo_id: Mapped[int] = mapped_column(
        BigInteger, primary_key=True, autoincrement=True
    )
    profile_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("bc_profiles.profile_id", ondelete="CASCADE"),
        nullable=False,
    )
    image_path: Mapped[str] = mapped_column(String(500), nullable=False)
    caption: Mapped[str | None] = mapped_column(String(300))
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class BcVenue(ApexBase):
    __tablename__ = "bc_venues"

    venue_id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    slug: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    venue_type: Mapped[str] = mapped_column(
        String(20), nullable=False, default="psf_office"
    )
    address: Mapped[str | None] = mapped_column(String(300))
    capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    open_from: Mapped[dtime] = mapped_column(Time, nullable=False)
    open_to: Mapped[dtime] = mapped_column(Time, nullable=False)
    is_bookable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSON, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class BcConnectionRequest(ApexBase):
    __tablename__ = "bc_connection_requests"

    request_id: Mapped[int] = mapped_column(
        BigInteger, primary_key=True, autoincrement=True
    )
    reference_code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    requester_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("bc_profiles.profile_id", ondelete="CASCADE"),
        nullable=False,
    )
    target_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("bc_profiles.profile_id", ondelete="CASCADE"),
        nullable=False,
    )
    meeting_kind: Mapped[str] = mapped_column(String(10), nullable=False, default="b2b")
    connect_purpose: Mapped[str] = mapped_column(
        String(30), nullable=False, default="explore"
    )
    subject: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)

    proposed_windows: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    mode: Mapped[str] = mapped_column(String(20), nullable=False, default="in_person")
    preferred_venue_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("bc_venues.venue_id", ondelete="SET NULL")
    )

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    response_token: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    decline_reason: Mapped[str | None] = mapped_column(Text)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSON, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class BcMeeting(ApexBase):
    __tablename__ = "bc_meetings"

    meeting_id: Mapped[int] = mapped_column(
        BigInteger, primary_key=True, autoincrement=True
    )
    request_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("bc_connection_requests.request_id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    reference_code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)

    venue_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("bc_venues.venue_id", ondelete="SET NULL")
    )
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    mode: Mapped[str] = mapped_column(String(20), nullable=False, default="in_person")
    meeting_link: Mapped[str | None] = mapped_column(String(400))

    facilitator_user_id: Mapped[int | None] = mapped_column(Integer)
    facilitator_name_cached: Mapped[str | None] = mapped_column(String(200))
    approved_by_user_id: Mapped[int | None] = mapped_column(Integer)
    approved_by_name_cached: Mapped[str | None] = mapped_column(String(200))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="scheduled")
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    outcome_notes: Mapped[str | None] = mapped_column(Text)
    outcome_rating: Mapped[int | None] = mapped_column(SmallInteger)
    deal_intent: Mapped[str | None] = mapped_column(String(20))

    fee_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2), nullable=False, default=0
    )
    fee_currency: Mapped[str] = mapped_column(String(3), nullable=False, default="RWF")
    payment_status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="not_required"
    )
    payment_ref: Mapped[str | None] = mapped_column(String(100))

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSON, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class BcFacilitator(ApexBase):
    __tablename__ = "bc_facilitators"

    facilitator_id: Mapped[int] = mapped_column(
        Integer, primary_key=True, autoincrement=True
    )
    user_id: Mapped[int] = mapped_column(Integer, unique=True, nullable=False)
    name_cached: Mapped[str | None] = mapped_column(String(200))
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
