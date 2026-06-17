from datetime import datetime, date
from sqlalchemy import (
    String,
    Integer,
    Boolean,
    Date,
    DateTime,
    Text,
    ForeignKey,
    CheckConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import INET, JSONB, CITEXT
from app.db.base import Base


class Account(Base):
    __tablename__ = "accounts"

    user_id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    firstname: Mapped[str] = mapped_column(String(150), nullable=False)
    lastname: Mapped[str] = mapped_column(String(150), nullable=False)
    full_name: Mapped[str] = mapped_column(String(301))
    gender: Mapped[str] = mapped_column(String(15), default="unspecified")
    telephone: Mapped[str] = mapped_column(String(20), nullable=False)
    email: Mapped[str] = mapped_column(CITEXT, unique=True, nullable=False)
    email_verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    position_code: Mapped[str | None] = mapped_column(
        String(6), ForeignKey("positions.position_code")
    )
    role_code: Mapped[str] = mapped_column(
        String(5), ForeignKey("roles.role_code"), nullable=False
    )
    department_code: Mapped[str | None] = mapped_column(
        String(5), ForeignKey("departments.department_code")
    )

    status: Mapped[str] = mapped_column(String(20), default="pending")
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    password_changed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    must_change_password: Mapped[bool] = mapped_column(Boolean, default=True)

    biography: Mapped[str] = mapped_column(Text, default="")
    profile_photo_path: Mapped[str | None] = mapped_column(String(500))
    join_date: Mapped[date | None] = mapped_column(Date)
    is_public_visible: Mapped[bool] = mapped_column(Boolean, default=False)
    ai_indexable: Mapped[bool] = mapped_column(Boolean, default=False)
    preferred_locale: Mapped[str] = mapped_column(String(5), default="en")

    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_login_ip: Mapped[str | None] = mapped_column(INET)
    failed_login_count: Mapped[int] = mapped_column(Integer, default=0)
    locked_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deactivated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    deactivated_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("accounts.user_id")
    )
    deactivation_reason: Mapped[str | None] = mapped_column(Text)

    extra_metadata: Mapped[dict] = mapped_column("metadata", JSONB, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    sessions = relationship("Session", back_populates="account", lazy="noload")
