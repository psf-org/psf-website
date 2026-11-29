from sqlalchemy import String, Boolean, Integer, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from app.db.base import Base


class Role(Base):
    __tablename__ = "roles"

    role_code: Mapped[str] = mapped_column(String(5), primary_key=True)
    role_name: Mapped[str] = mapped_column(String(100), nullable=False)
    hierarchy_level: Mapped[int] = mapped_column(Integer, default=5)
    is_system_role: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
