from datetime import datetime, date
from sqlalchemy import String, Boolean, Date, DateTime, ForeignKey, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class EmploymentTimeline(Base):
    __tablename__ = "employment_timeline"

    timeline_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("accounts.user_id"), nullable=False)
    position_code: Mapped[str] = mapped_column(
        String(6), ForeignKey("positions.position_code"), nullable=False
    )
    department_code: Mapped[str] = mapped_column(
        String(5), ForeignKey("departments.department_code"), nullable=False
    )
    role_code: Mapped[str] = mapped_column(
        String(5), ForeignKey("roles.role_code"), nullable=False
    )
    started_at: Mapped[date] = mapped_column(Date, nullable=False)
    ended_at: Mapped[date | None] = mapped_column(Date)
    change_reason: Mapped[str | None] = mapped_column(String(50))
    is_visible_on_profile: Mapped[bool] = mapped_column(Boolean, default=True)
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("accounts.user_id")
    )
