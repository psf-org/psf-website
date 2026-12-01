from pydantic import BaseModel, Field, field_validator


# ==========================================================
# Public tracking beacon
# ==========================================================


class TrackViewRequest(BaseModel):
    path: str = Field(..., min_length=1, max_length=2000)
    session_id: str | None = Field(None, max_length=128)
    referrer: str | None = Field(None, max_length=2000)
    language: str | None = None

    @field_validator("language")
    @classmethod
    def _lang(cls, v: str | None) -> str | None:
        v = (v or "").lower()[:2]
        return v if v in ("en", "rw", "fr") else None


class TrackViewResponse(BaseModel):
    ok: bool
    counted: bool = False


# ==========================================================
# Admin analytics report
# ==========================================================


class AnalyticsOverview(BaseModel):
    total_views: int
    unique_sessions: int
    period_label: str
    period_start: str
    period_end: str


class TopPage(BaseModel):
    path: str
    views: int


class DailyViews(BaseModel):
    date: str
    views: int


class CountryBreakdown(BaseModel):
    country_code: str
    views: int


class DeviceBreakdown(BaseModel):
    ua_class: str
    views: int


class ReferrerBreakdown(BaseModel):
    host: str
    views: int


class TopArticle(BaseModel):
    slug: str
    title: str
    views: int
    readers: int
    total_views: int
    published_at: str | None = None


class SectionViews(BaseModel):
    section: str
    views: int


class AnalyticsReport(BaseModel):
    overview: AnalyticsOverview
    top_pages: list[TopPage] = Field(default_factory=list)
    daily: list[DailyViews] = Field(default_factory=list)
    countries: list[CountryBreakdown] = Field(default_factory=list)
    devices: list[DeviceBreakdown] = Field(default_factory=list)
    referrers: list[ReferrerBreakdown] = Field(default_factory=list)
    top_articles: list[TopArticle] = Field(default_factory=list)
    sections: list[SectionViews] = Field(default_factory=list)
