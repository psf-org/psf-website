from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.api.deps import require_privilege
from app.models import Account
from app.schemas import AnalyticsReport
from app.schemas.analytics import TrackViewRequest, TrackViewResponse
from app.services.analytics import build_report, track_view


# ---------------------------------------------------------------------------
# ADMIN — analytics report (requires report_generate)
# ---------------------------------------------------------------------------
router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/views", response_model=AnalyticsReport)
async def analytics_views(
    days: int = Query(30, ge=1, le=365),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("report_generate")),
):
    return AnalyticsReport(**(await build_report(apex_db, days=days)))


# ---------------------------------------------------------------------------
# PUBLIC — page-view beacon (no auth). Mounted at /api/v1/public/views
# ---------------------------------------------------------------------------
public_router = APIRouter(prefix="/public", tags=["public-analytics"])


@public_router.post("/views", response_model=TrackViewResponse)
async def track_page_view(
    payload: TrackViewRequest,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    # Best-effort geo/UA from headers (Cloudflare/AOS may set country header).
    country = (
        request.headers.get("cf-ipcountry")
        or request.headers.get("x-country")
        or request.headers.get("x-geo-country")
    )
    user_agent = request.headers.get("user-agent")

    await track_view(
        apex_db,
        path=payload.path,
        session_id=payload.session_id,
        referrer=payload.referrer,
        language=payload.language,
        user_agent=user_agent,
        country_code=country,
    )
    return TrackViewResponse(ok=True)
