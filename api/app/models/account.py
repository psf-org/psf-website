from datetime import datetime, date, timezone

from sqlalchemy import (
    FetchedValue,
    String,
    Boolean,
    DateTime,
    Date,
    ForeignKey,
    Integer,
    Text,
)
from sqlalchemy.dialects.postgresql import INET, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Account(Base):
    __tablename__ = "accounts"

    user_id: Mapped[int] = mapped_column(primary_key=True)

    # Identity
    username: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    firstname: Mapped[str] = mapped_column(String(150), nullable=False)
    lastname: Mapped[str] = mapped_column(String(150), nullable=False)

    # NOTE: PostgreSQL has a real "full_name" column in this table, declared as
    #
    #   full_name VARCHAR GENERATED ALWAYS AS (firstname || ' ' || lastname) STORED
    #
    # We intentionally DO NOT map it via SQLAlchemy:
    #  - INSERT/UPDATE: SQLAlchemy would refuse PostgreSQL's GeneratedAlwaysError
    #  - With Computed() annotation, SQLAlchemy makes the column behave as a
    #    deferred attribute in async mode and triggers MissingGreenlet on
    #    .model_validate() / .full_name access outside the session greenlet
    #
    # Instead we expose it as a Python @property below. Pydantic schemas with
    # full_name field resolve via from_attributes=True with no IO.

    gender: Mapped[str] = mapped_column(
        String(20), nullable=False, default="unspecified"
    )
    telephone: Mapped[str] = mapped_column(String(20), nullable=False)

    # Email (CITEXT)
    email: Mapped[str] = mapped_column(unique=True, nullable=False)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Role assignment
    position_code: Mapped[str | None] = mapped_column(
        String(6), ForeignKey("positions.position_code")
    )
    role_code: Mapped[str] = mapped_column(
        String(5), ForeignKey("roles.role_code"), nullable=False
    )
    department_code: Mapped[str | None] = mapped_column(
        String(5), ForeignKey("departments.department_code")
    )

    # Status
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")

    # Auth
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    password_changed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    must_change_password: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )

    # Profile content
    biography: Mapped[str] = mapped_column(Text, nullable=False, default="")
    profile_photo_path: Mapped[str | None] = mapped_column(String(500))
    join_date: Mapped[date | None] = mapped_column(Date)
    staff_code: Mapped[str] = mapped_column(String(10), unique=True, server_default=FetchedValue())
    reports_to_user_id: Mapped[int | None] = mapped_column(ForeignKey("accounts.user_id", ondelete="SET NULL"))
    employment_type: Mapped[str | None] = mapped_column(String(20))
    contract_end_date: Mapped[date | None] = mapped_column(Date)
    work_location: Mapped[str | None] = mapped_column(String(120))
    work_province: Mapped[str | None] = mapped_column(String(30))
    work_district: Mapped[str | None] = mapped_column(String(40))

    # Visibility / discoverability
    is_public_visible: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    ai_indexable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    preferred_locale: Mapped[str] = mapped_column(
        String(5), nullable=False, default="en"
    )

    # Login tracking
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_login_ip: Mapped[str | None] = mapped_column(INET)
    failed_login_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    # Deactivation
    deactivated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deactivated_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("accounts.user_id")
    )
    deactivation_reason: Mapped[str | None] = mapped_column(String(255))

    # Generic JSONB metadata — Python attribute renamed because SQLAlchemy's
    # Declarative reserves the name "metadata"
    extra_metadata: Mapped[dict] = mapped_column(
        "metadata",
        JSONB,
        nullable=False,
        default=dict,
    )

    # Audit timestamps — Python-side defaults so INSERTs populate them
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_now,
        onupdate=_now,
    )

    # ============================================================
    # Python-only full_name accessor (DB column is GENERATED ALWAYS,
    # not managed by ORM — see comment above)
    # ============================================================

    @property
    def full_name(self) -> str:
        return f"{self.firstname} {self.lastname}"
