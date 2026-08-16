from datetime import datetime
from sqlalchemy import String, Integer, DateTime, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.apex_base import ApexBase


class NewsletterSubscriber(ApexBase):
    __tablename__ = "newsletter_subscribers"

    subscriber_id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(300), unique=True, nullable=False)
    full_name: Mapped[str | None] = mapped_column(String(300))

    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    language: Mapped[str] = mapped_column(String(5), nullable=False, default="en")
    categories: Mapped[list] = mapped_column(
        JSONB, nullable=False, default=lambda: ["general"]
    )

    source: Mapped[str] = mapped_column(String(50), nullable=False, default="website")
    source_url: Mapped[str | None] = mapped_column(String(500))
    ip_address: Mapped[str | None] = mapped_column(String(45))
    user_agent: Mapped[str | None] = mapped_column(Text)

    confirmation_token: Mapped[str | None] = mapped_column(String(128))
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    unsubscribe_token: Mapped[str] = mapped_column(String(128), nullable=False)
    unsubscribed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    unsubscribe_reason: Mapped[str | None] = mapped_column(Text)

    last_email_sent_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    total_emails_sent: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    bounce_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    extra_metadata: Mapped[dict] = mapped_column(
        "metadata", JSONB, nullable=False, default=dict
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
