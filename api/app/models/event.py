from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo
from sqlalchemy import String, Boolean, DateTime, Text, BigInteger, Integer, SmallInteger
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column
from app.db.apex_base import ApexBase
def survey_config(meta: dict | None) -> dict:
    """GUIDE-031-Fix2: per-event survey settings (metadata.feedback_form), cleaned. Only exhibitions use them."""
    f = (meta or {}).get("feedback_form") if isinstance(meta, dict) else None
    f = f if isinstance(f, dict) else {}
    extra = []
    for n, q in enumerate([q for q in (f.get("extra") or []) if isinstance(q, dict)][:3], start=1):
        en = str(q.get("q") or "").strip()[:160]
        if en:
            extra.append({"id": f"q{n}", "q": en, "q_fr": str(q.get("q_fr") or "").strip()[:160] or None,
                          "type": "yesno" if q.get("type") == "yesno" else "text"})
    return {"business": f.get("business", True) is not False, "membership": f.get("membership", True) is not False,
            "extra": extra, "sms_thanks": f.get("sms_thanks") is True}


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
 # GUIDE-029: columns that existed in the table but were not mapped (the form sent them, nothing was saved)
 is_all_day: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
 registration_required: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
 attendee_capacity: Mapped[int | None] = mapped_column(Integer)
 registration_deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
 ai_indexable: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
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

 # ---- GUIDE-029: read-only views used by the schemas ----
 @property
 def registration(self) -> dict:
  m = self.extra_metadata if isinstance(self.extra_metadata, dict) else {}
  r = m.get("registration") if isinstance(m.get("registration"), dict) else {}
  mode = r.get("mode") or ("external" if self.registration_url else "none")
  fields = [str(f)[:60] for f in (r.get("fields") or []) if str(f).strip()][:3]
  return {"mode": mode if mode in ("none", "external", "self") else "none", "fields": fields,
          "open": r.get("open", True) is not False}

 @property
 def programme(self) -> list[dict]:
  """GUIDE-031: the day-by-day programme / line-up (opening, artists, activities), updated while the event runs.
  Stored in metadata.programme; returned sorted by day and time."""
  m = self.extra_metadata if isinstance(self.extra_metadata, dict) else {}
  items = [i for i in (m.get("programme") or []) if isinstance(i, dict) and i.get("date") and i.get("title")]
  return sorted(items, key=lambda i: (str(i.get("date")), str(i.get("time") or "99:99")))

 @property
 def feedback_form(self) -> dict:
  """GUIDE-031-Fix2: survey settings for exhibitions (business / membership questions, up to 3 own questions)."""
  return survey_config(self.extra_metadata)

 @property
 def programme_updated_at(self) -> str | None:
  m = self.extra_metadata if isinstance(self.extra_metadata, dict) else {}
  return m.get("programme_updated_at")

 @property
 def registration_mode(self) -> str:
  return self.registration["mode"]

 @property
 def slug_locked(self) -> bool:
  return self.published_at is not None

 @property
 def effective_end(self) -> datetime:
  """GUIDE-031-Fix2: same rule as SQL psf_event_end (apex/058): the end of the last day in Kigali (end date, or the
  start date when there is none), or of the last programme day if later."""
  kgl = ZoneInfo("Africa/Kigali")
  end = max(self.ends_at or self.starts_at, self.starts_at)
  last = end.astimezone(kgl).date()
  m = self.extra_metadata if isinstance(self.extra_metadata, dict) else {}
  for i in m.get("programme") or []:
   try:
    d = date.fromisoformat(str(i.get("date"))[:10]) if isinstance(i, dict) else None
   except ValueError:
    d = None
   if d and last < d < last + timedelta(days=400):
    last = d
  return datetime.combine(last + timedelta(days=1), time(0), kgl) - timedelta(seconds=1)

 def _is_over(self) -> bool:
  return self.starts_at is not None and self.effective_end < datetime.now(timezone.utc)

 @property
 def placeholder(self) -> bool:
  """GUIDE-029: "details being confirmed" only for a seeded edition nobody has completed yet, and never once over."""
  m = self.extra_metadata if isinstance(self.extra_metadata, dict) else {}
  if not m.get("placeholder") or self._is_over():
   return False
  return (self.description_en or "").startswith("Dates and venue are being confirmed") or not self.description_en

 @property
 def public_date_tbc(self) -> bool:
  """The public "date to be confirmed": only while the event is still to come (a past event's dates are known)."""
  return bool(self.date_tbc) and not self._is_over()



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
