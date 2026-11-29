from datetime import datetime
from sqlalchemy import BigInteger, Boolean, DateTime, Float, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.apex_base import ApexBase


class AiInquiry(ApexBase):
    __tablename__ = "ai_inquiries"

    inquiry_id: Mapped[int] = mapped_column(
        BigInteger, primary_key=True, autoincrement=True
    )
    question: Mapped[str] = mapped_column(Text, nullable=False)
    context_url: Mapped[str | None] = mapped_column(String(500))
    submitter_name: Mapped[str | None] = mapped_column(String(300))
    submitter_email: Mapped[str | None] = mapped_column(String(300))
    language: Mapped[str] = mapped_column(String(10), default="en")
    status: Mapped[str] = mapped_column(String(20), default="new", nullable=False)
    answer: Mapped[str | None] = mapped_column(Text)
    ip_address: Mapped[str | None] = mapped_column(String(64))
    user_agent: Mapped[str | None] = mapped_column(String(400))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    answered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    auto_answer: Mapped[str | None] = mapped_column(Text)
    answer_source: Mapped[str | None] = mapped_column(String(12))
    confidence: Mapped[float | None] = mapped_column(Float)
    topic: Mapped[str | None] = mapped_column(String(30))
    is_reusable: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    answered_by_user_id: Mapped[int | None] = mapped_column(BigInteger)
    answered_by_name_cached: Mapped[str | None] = mapped_column(String(300))
