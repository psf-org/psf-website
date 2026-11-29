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
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class Cluster(ApexBase):
    __tablename__ = "clusters"

    cluster_id: Mapped[int] = mapped_column(primary_key=True)
    cluster_code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)

    name_en: Mapped[str] = mapped_column(String(200), nullable=False)
    name_rw: Mapped[str | None] = mapped_column(String(200))
    name_fr: Mapped[str | None] = mapped_column(String(200))
    tagline_en: Mapped[str | None] = mapped_column(String(300))
    tagline_rw: Mapped[str | None] = mapped_column(String(300))
    tagline_fr: Mapped[str | None] = mapped_column(String(300))
    description_en: Mapped[str | None] = mapped_column(Text)
    description_rw: Mapped[str | None] = mapped_column(Text)
    description_fr: Mapped[str | None] = mapped_column(Text)
    content_en: Mapped[str | None] = mapped_column(Text)
    content_rw: Mapped[str | None] = mapped_column(Text)
    content_fr: Mapped[str | None] = mapped_column(Text)

    cover_image_path: Mapped[str | None] = mapped_column(String(500))
    icon_image_path: Mapped[str | None] = mapped_column(String(500))

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    associations_publicly_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class ClusterLeader(ApexBase):
    __tablename__ = "cluster_leaders"

    leader_id: Mapped[int] = mapped_column(primary_key=True)
    cluster_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("clusters.cluster_id", ondelete="CASCADE"),
        nullable=False,
    )

    # Cross-DB ref to accounts.user_id — bare BIGINT
    staff_user_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    organization: Mapped[str | None] = mapped_column(String(200))
    staff_name_cached: Mapped[str] = mapped_column(String(300), nullable=False)
    staff_position_cached: Mapped[str | None] = mapped_column(String(200))
    staff_email_cached: Mapped[str | None] = mapped_column(String(300))
    staff_photo_path: Mapped[str | None] = mapped_column(String(500))

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    bio_en: Mapped[str | None] = mapped_column(Text)
    bio_rw: Mapped[str | None] = mapped_column(Text)
    bio_fr: Mapped[str | None] = mapped_column(Text)

    term_start: Mapped[date] = mapped_column(Date, nullable=False)
    term_end: Mapped[date | None] = mapped_column(Date)
    is_current: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    achievements_en: Mapped[str | None] = mapped_column(Text)
    achievements_rw: Mapped[str | None] = mapped_column(Text)
    achievements_fr: Mapped[str | None] = mapped_column(Text)

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )


class Association(ApexBase):
    __tablename__ = "associations"

    association_id: Mapped[int] = mapped_column(primary_key=True)
    cluster_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("clusters.cluster_id", ondelete="RESTRICT"),
        nullable=False,
    )

    association_name: Mapped[str] = mapped_column(String(300), nullable=False)
    association_code: Mapped[str | None] = mapped_column(String(30))
    description: Mapped[str | None] = mapped_column(Text)

    leader_name: Mapped[str] = mapped_column(String(300), nullable=False)
    leader_position: Mapped[str] = mapped_column(
        String(150), nullable=False, default="Chairperson"
    )
    leader_photo_path: Mapped[str | None] = mapped_column(String(500))
    leader_bio: Mapped[str | None] = mapped_column(Text)

    company_name: Mapped[str | None] = mapped_column(String(300))
    tin_number: Mapped[str | None] = mapped_column(String(20))
    email: Mapped[str | None] = mapped_column(String(300))
    telephone: Mapped[str | None] = mapped_column(String(50))
    address: Mapped[str | None] = mapped_column(String(500))
    website_url: Mapped[str | None] = mapped_column(String(500))

    # PSF staff in charge — cross-DB ref to accounts.user_id
    managed_by_user_id: Mapped[int | None] = mapped_column(BigInteger)
    managed_by_name_cached: Mapped[str | None] = mapped_column(String(300))
    managed_by_email_cached: Mapped[str | None] = mapped_column(String(300))

    is_publicly_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
