from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
# ==========================================================
# Admin schemas (used by /content/events endpoints)
# ==========================================================
class EventListItem(BaseModel):
 """Admin list card"""
 model_config = ConfigDict(from_attributes=True)
 event_id: int
 slug: str
 title_en: str
 subtitle_en: str | None = None
 event_type: str
 series: str | None = None
 date_tbc: bool = False
 starts_at: datetime
 ends_at: datetime | None = None
 location_name: str | None = None
 status: str
 is_featured: bool = False
 is_publicly_visible: bool = True
 cover_image_path: str | None = None
 author_name_cached: str | None = None
 published_at: datetime | None = None
 created_at: datetime
 updated_at: datetime
class EventListResponse(BaseModel):
 items: list[EventListItem] = Field(default_factory=list)
 total: int = 0
 page: int = 1
 size: int = 20
 pages: int = 0
class EventDetail(BaseModel):
 """Admin full detail"""
 model_config = ConfigDict(from_attributes=True)
 event_id: int
 slug: str
 title_en: str
 title_rw: str | None = None
 title_fr: str | None = None
 subtitle_en: str | None = None
 subtitle_rw: str | None = None
 subtitle_fr: str | None = None
 description_en: str | None = None
 description_rw: str | None = None
 description_fr: str | None = None
 body_en: str | None = None
 body_rw: str | None = None
 body_fr: str | None = None
 event_type: str
 series: str | None = None
 date_tbc: bool = False
 organisers: str | None = None
 starts_at: datetime
 ends_at: datetime | None = None
 location_name: str | None = None
 location_address: str | None = None
 contact_email: str | None = None
 contact_phone: str | None = Field(default=None, max_length=40)
 registration_url: str | None = None
 cover_image_path: str | None = None
 status: str
 is_featured: bool
 is_publicly_visible: bool
 is_all_day: bool = False
 registration_required: bool = False
 attendee_capacity: int | None = None
 registration_deadline: datetime | None = None
 ai_indexable: bool = True
 registration: dict = Field(default_factory=dict)   # GUIDE-029: {"mode": none|external|self, "fields": [up to 3 labels]}
 slug_locked: bool = False                          # the address cannot change once published
 programme: list[dict] = Field(default_factory=list)   # GUIDE-031: day-by-day programme / line-up
 programme_updated_at: str | None = None
 feedback_form: dict = Field(default_factory=dict)   # GUIDE-031-Fix2: exhibition survey settings
 published_at: datetime | None = None
 author_user_id: int | None = None
 author_name_cached: str | None = None
 created_at: datetime
 updated_at: datetime
class EventCreate(BaseModel):
 slug: str = Field(min_length=2, max_length=200)
 title_en: str = Field(min_length=2, max_length=300)
 title_rw: str | None = None
 title_fr: str | None = None
 subtitle_en: str | None = None
 subtitle_rw: str | None = None
 subtitle_fr: str | None = None
 description_en: str | None = None
 description_rw: str | None = None
 description_fr: str | None = None
 body_en: str | None = None
 body_rw: str | None = None
 body_fr: str | None = None
 event_type: str = Field(
  default="other",
  pattern="^(exhibition|ritf_expo|gbf|forum|conference|workshop|webinar|meeting|trade_mission|ceremony|other)$",
 )
 series: str | None = Field(default=None, max_length=50)
 date_tbc: bool = False
 organisers: str | None = Field(default=None, max_length=300)
 starts_at: datetime
 ends_at: datetime | None = None
 location_name: str | None = None
 location_address: str | None = None
 contact_email: str | None = None
 contact_phone: str | None = Field(default=None, max_length=40)
 registration_url: str | None = None
 cover_image_path: str | None = None
 is_featured: bool = False
 is_publicly_visible: bool = True
class EventUpdate(BaseModel):
 model_config = ConfigDict(extra="ignore")
 slug: str | None = Field(default=None, min_length=2, max_length=200, pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
 is_all_day: bool | None = None
 registration_required: bool | None = None
 attendee_capacity: int | None = Field(default=None, ge=1, le=1000000)
 registration_deadline: datetime | None = None
 ai_indexable: bool | None = None
 registration: dict | None = None
 programme: list[dict] | None = Field(default=None, max_length=80)   # GUIDE-031
 feedback_form: dict | None = None   # GUIDE-031-Fix2: {business, membership, sms_thanks, extra: [{q, q_fr, type}]}
 title_en: str | None = None
 title_rw: str | None = None
 title_fr: str | None = None
 subtitle_en: str | None = None
 subtitle_rw: str | None = None
 subtitle_fr: str | None = None
 description_en: str | None = None
 description_rw: str | None = None
 description_fr: str | None = None
 body_en: str | None = None
 body_rw: str | None = None
 body_fr: str | None = None
 event_type: str | None = Field(default=None, pattern="^(exhibition|ritf_expo|gbf|forum|conference|workshop|webinar|meeting|trade_mission|ceremony|other)$")
 series: str | None = Field(default=None, max_length=50)
 date_tbc: bool | None = None
 organisers: str | None = Field(default=None, max_length=300)
 starts_at: datetime | None = None
 ends_at: datetime | None = None
 location_name: str | None = None
 location_address: str | None = None
 contact_email: str | None = None
 contact_phone: str | None = Field(default=None, max_length=40)
 registration_url: str | None = None
 is_featured: bool | None = None
 is_publicly_visible: bool | None = None


class EventSeriesIn(BaseModel):
 series_key: str = Field(min_length=2, max_length=50, pattern="^[a-z0-9-]+$")
 name: str = Field(min_length=2, max_length=200)
 short_name: str | None = Field(default=None, max_length=40)
 kind: str = Field(default="other", pattern="^(exhibition|forum|other)$")
 description_en: str | None = None
 usual_months: str | None = Field(default=None, max_length=80)
 usual_venue: str | None = Field(default=None, max_length=300)
 usual_weeks: int | None = Field(default=None, ge=1, le=12)
 display_order: int = 100
 is_active: bool = True


class EventSeriesOut(EventSeriesIn):
 model_config = ConfigDict(from_attributes=True)
 series_key: str
 events: int = 0


class EventStatusUpdate(BaseModel):
 target_status: str = Field(pattern="^(draft|published|archived)$")
# ==========================================================
# Public schemas (used by /public/events endpoints)
# ==========================================================
class PublicEventSummary(BaseModel):
 """Card view for the public site. Aliases starts_at→start_at,
 ends_at→end_at, location_name→venue so the frontend from Doc 11
 works without changes."""
 model_config = ConfigDict(from_attributes=True, populate_by_name=True)
 event_id: int
 slug: str
 title_en: str
 subtitle_en: str | None = None
 event_type: str
 series: str | None = None
 date_tbc: bool = Field(default=False, validation_alias="public_date_tbc")   # GUIDE-029: never on a past event
 organisers: str | None = None
 start_at: datetime = Field(validation_alias="starts_at")
 end_at: datetime | None = Field(default=None, validation_alias="ends_at")
 venue: str | None = Field(default=None, validation_alias="location_name")
 location_summary: str | None = None
 contact_email: str | None = None
 contact_phone: str | None = Field(default=None, max_length=40)
 cover_image_path: str | None = None
 registration_url: str | None = None
 is_featured: bool = False
 title_fr: str | None = None
 subtitle_fr: str | None = None
 placeholder: bool = False                     # GUIDE-029: "details being confirmed" only while this is true
 registration_mode: str = "none"               # none | external | self
 programme: list[dict] = Field(default_factory=list)   # GUIDE-031: opening, artists, activities by day
 programme_updated_at: str | None = None
 effective_end: datetime | None = None
class PublicEventDetail(PublicEventSummary):
 """Detail view for the public site"""
 description_en: str | None = None
 body_en: str | None = None
 description_fr: str | None = None
 body_fr: str | None = None
 feedback_form: dict = Field(default_factory=dict)   # GUIDE-031-Fix2
 venue_address: str | None = Field(default=None, validation_alias="location_address")
class PublicEventsResponse(BaseModel):
 items: list[PublicEventSummary] = Field(default_factory=list)
 total: int = 0
