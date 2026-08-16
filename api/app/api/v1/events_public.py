from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.schemas.events import (
    PublicEventSummary,
    PublicEventDetail,
    PublicEventsResponse,
)
from app.services.events import list_public_events, get_public_event_by_slug

router = APIRouter(prefix="/public/events", tags=["public-events"])


@router.get("", response_model=PublicEventsResponse)
async def public_events(
    status: str = Query("all", pattern="^(all|upcoming|past|featured)$"),
    event_type: str | None = Query(None),
    series: str | None = Query(None),
    featured: bool = Query(False),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_apex_db),
):
    rows = await list_public_events(
        db,
        status=status,
        event_type=event_type,
        series=series,
        featured_only=featured,
        limit=limit,
    )
    return PublicEventsResponse(
        items=[PublicEventSummary.model_validate(r) for r in rows],
        total=len(rows),
    )


@router.get("/{slug}", response_model=PublicEventDetail)
async def public_event_detail(slug: str, db: AsyncSession = Depends(get_apex_db)):
    ev = await get_public_event_by_slug(db, slug)
    return PublicEventDetail.model_validate(ev)
