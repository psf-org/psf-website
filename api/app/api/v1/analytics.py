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
