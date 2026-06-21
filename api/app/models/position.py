from sqlalchemy import String, Integer, DateTime
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
from app.db.base import Base


class Position(Base):
    __tablename__ = "positions"

    position_code: Mapped[str] = mapped_column(String(6), primary_key=True)
    position_name: Mapped[str] = mapped_column(String(200), nullable=False)
    position_acronym: Mapped[str] = mapped_column(String(10), default="")
    position_status: Mapped[str] = mapped_column(String(20), default="Active")
    hierarchy_level: Mapped[int] = mapped_column(Integer, default=5)
    display_order: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
