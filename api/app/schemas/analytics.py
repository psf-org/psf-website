from pydantic import BaseModel, Field


# ==========================================================
# Public tracking beacon
# ==========================================================


class TrackViewRequest(BaseModel):
    path: str = Field(..., min_length=1, max_length=500)
    session_id: str = Field(..., min_length=8, max_length=128)
    referrer: str | None = Field(None, max_length=500)
    language: str | None = Field(None, pattern="^(en|rw|fr)$")


class TrackViewResponse(BaseModel):
    ok: bool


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


class AnalyticsReport(BaseModel):
    overview: AnalyticsOverview
    top_pages: list[TopPage] = Field(default_factory=list)
    daily: list[DailyViews] = Field(default_factory=list)
    countries: list[CountryBreakdown] = Field(default_factory=list)
    devices: list[DeviceBreakdown] = Field(default_factory=list)
