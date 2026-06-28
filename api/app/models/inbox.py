from datetime import datetime
from sqlalchemy import String, BigInteger, Boolean, DateTime, Text, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class InboxMessage(ApexBase):
    __tablename__ = "inbox_messages"

    message_id: Mapped[int] = mapped_column(primary_key=True)

    category: Mapped[str] = mapped_column(String(20), nullable=False)
    subject: Mapped[str | None] = mapped_column(String(300))
    body: Mapped[str] = mapped_column(Text, nullable=False)

    submitter_name: Mapped[str] = mapped_column(String(300), nullable=False)
    submitter_email: Mapped[str | None] = mapped_column(String(300))
    submitter_phone: Mapped[str | None] = mapped_column(String(50))
    submitter_organization: Mapped[str | None] = mapped_column(String(300))

    service_category: Mapped[str | None] = mapped_column(String(30))
    service_event_id: Mapped[int | None] = mapped_column(
        ForeignKey("events.event_id", ondelete="SET NULL")
    )

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="new")
    assigned_to_user_id: Mapped[int | None] = mapped_column(BigInteger)
    assigned_to_name_cached: Mapped[str | None] = mapped_column(String(300))

    response_text: Mapped[str | None] = mapped_column(Text)
    response_via: Mapped[str | None] = mapped_column(String(20))
    responded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    responded_by_user_id: Mapped[int | None] = mapped_column(BigInteger)
    responded_by_name_cached: Mapped[str | None] = mapped_column(String(300))

    is_testimonial_approved: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    testimonial_display_text: Mapped[str | None] = mapped_column(Text)
    testimonial_approved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True)
    )
    testimonial_approved_by_user_id: Mapped[int | None] = mapped_column(BigInteger)

    source_url: Mapped[str | None] = mapped_column(String(500))
    submitter_ip: Mapped[str | None] = mapped_column(String(50))
    submitter_user_agent: Mapped[str | None] = mapped_column(String(500))
    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
