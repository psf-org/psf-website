from datetime import datetime
from sqlalchemy import String, DateTime
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class PageView(ApexBase):
    __tablename__ = "page_views"

    view_id: Mapped[int] = mapped_column(primary_key=True)
    path: Mapped[str] = mapped_column(String(500), nullable=False)
    session_id_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    referrer_host: Mapped[str | None] = mapped_column(String(200))
    country_code: Mapped[str | None] = mapped_column(String(2))
    user_agent_class: Mapped[str] = mapped_column(
        String(16), nullable=False, default="unknown"
    )
    language: Mapped[str | None] = mapped_column(String(5))
    viewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
