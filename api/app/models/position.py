from datetime import datetime

from sqlalchemy import DateTime, Integer, String, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

# Sections of the public leadership pages a position can appear in.
LEADERSHIP_TIERS = ("ceo", "deputy", "executive", "director", "senior")


class Position(Base):
    __tablename__ = "positions"

    position_code: Mapped[str] = mapped_column(String(6), primary_key=True)
    position_name: Mapped[str] = mapped_column(String(200), nullable=False)
    position_acronym: Mapped[str] = mapped_column(String(10), default="")
    position_status: Mapped[str] = mapped_column(String(20), default="Active")
    default_department_code: Mapped[str | None] = mapped_column(String(5), nullable=True)
    default_role_code: Mapped[str | None] = mapped_column(String(5), nullable=True)
    hierarchy_level: Mapped[int] = mapped_column(Integer, default=5)
    display_order: Mapped[int] = mapped_column(Integer, default=0)
    extra_metadata: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict, server_default=text("'{}'::jsonb"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))

    @property
    def leadership_tier(self) -> str | None:
        tier = (self.extra_metadata or {}).get("leadership_tier")
        return tier if tier in LEADERSHIP_TIERS else None

    @property
    def leadership_order(self) -> int:
        try:
            return int((self.extra_metadata or {}).get("leadership_order") or 0)
        except (TypeError, ValueError):
            return 0
