from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, Text, BigInteger, Integer, SmallInteger
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from app.db.apex_base import ApexBase
class Event(ApexBase):
 __tablename__ = "events"
 event_id: Mapped[int] = mapped_column(primary_key=True)
 slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
 # Multilang title / subtitle / description / body
 title_en: Mapped[str] = mapped_column(String(300), nullable=False)
 title_rw: Mapped[str | None] = mapped_column(String(300))
 title_fr: Mapped[str | None] = mapped_column(String(300))
 subtitle_en: Mapped[str | None] = mapped_column(String(500))
 subtitle_rw: Mapped[str | None] = mapped_column(String(500))
 subtitle_fr: Mapped[str | None] = mapped_column(String(500))
 description_en: Mapped[str | None] = mapped_column(Text)
 description_rw: Mapped[str | None] = mapped_column(Text)
 description_fr: Mapped[str | None] = mapped_column(Text)
 body_en: Mapped[str | None] = mapped_column(Text)
 body_rw: Mapped[str | None] = mapped_column(Text)
 body_fr: Mapped[str | None] = mapped_column(Text)
 # Categorization
 event_type: Mapped[str] = mapped_column(String(30), nullable=False, default="other")
 series: Mapped[str | None] = mapped_column(String(50))
 # True = exact dates not fixed yet: the public site shows only the month
 date_tbc: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
 organisers: Mapped[str | None] = mapped_column(String(300))
 # Timing — REAL column names
 starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
 ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
 # Location — REAL column names
 location_name: Mapped[str | None] = mapped_column(String(300))
 location_address: Mapped[str | None] = mapped_column(String(500))
 # Contact
 contact_email: Mapped[str | None] = mapped_column(String(200))
 contact_phone: Mapped[str | None] = mapped_column(String(40))
 # Registration
 registration_url: Mapped[str | None] = mapped_column(String(500))
 # Media
 cover_image_path: Mapped[str | None] = mapped_column(String(500))
 # Lifecycle
 status: Mapped[str] = mapped_column(String(20), nullable=False, default="draft")
 is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
 is_publicly_visible: Mapped[bool] = mapped_column(
  Boolean, nullable=False, default=True
 )
 published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
 # Author
 author_user_id: Mapped[int | None] = mapped_column(BigInteger)
 author_name_cached: Mapped[str | None] = mapped_column(String(200))
 # Metadata & audit
 extra_metadata: Mapped[dict] = mapped_column(
  "metadata", JSONB, nullable=False, default=dict
 )
 created_at: Mapped[datetime] = mapped_column(
  DateTime(timezone=True), nullable=False
 )
 updated_at: Mapped[datetime] = mapped_column(
  DateTime(timezone=True), nullable=False
 )



class EventSeries(ApexBase):
 """A recurring event (RITF Expo, provincial expos, NBF, GBF …). Migration apex/048."""
 __tablename__ = "event_series"
 series_key: Mapped[str] = mapped_column(String(50), primary_key=True)
 name: Mapped[str] = mapped_column(String(200), nullable=False)
 short_name: Mapped[str | None] = mapped_column(String(40))
 kind: Mapped[str] = mapped_column(String(20), nullable=False, default="other")
 description_en: Mapped[str | None] = mapped_column(Text)
 usual_months: Mapped[str | None] = mapped_column(String(80))
 usual_venue: Mapped[str | None] = mapped_column(String(300))
 usual_weeks: Mapped[int | None] = mapped_column(SmallInteger)
 display_order: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
 is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
 created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default="now()")
 updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default="now()")
