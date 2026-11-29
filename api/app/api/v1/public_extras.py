from fastapi import APIRouter, Depends, Request, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.schemas import TrackViewRequest, TrackViewResponse
from app.services.analytics import track_view

from app.db.apex_session import get_apex_db
from app.api.deps import get_client_ip
from app.schemas import (
    StatsOverview,
    PublicTestimonialsResponse,
    PublicTestimonial,
    NewsletterSubscribeRequest,
    NewsletterSubscribeResponse,
)
from app.services.public_endpoints import (
    fetch_stats_overview,
    fetch_public_testimonials,
    subscribe_newsletter,
    unsubscribe_newsletter,
)


router = APIRouter(prefix="/public", tags=["public-extras"])


@router.get("/stats/overview", response_model=StatsOverview)
async def stats_overview(apex_db: AsyncSession = Depends(get_apex_db)):
    return StatsOverview(**(await fetch_stats_overview(apex_db)))


@router.get("/testimonials", response_model=PublicTestimonialsResponse)
async def public_testimonials(
    limit: int = Query(10, ge=1, le=50),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    items = await fetch_public_testimonials(apex_db, limit=limit)
    return PublicTestimonialsResponse(
        items=[PublicTestimonial.model_validate(it) for it in items],
        total=len(items),
    )


@router.post("/newsletter/subscribe", response_model=NewsletterSubscribeResponse)
async def newsletter_subscribe(
    payload: NewsletterSubscribeRequest,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    result = await subscribe_newsletter(
        apex_db,
        email=payload.email,
        full_name=payload.full_name,
        language=payload.language,
        categories=payload.categories,
        source_url=payload.source_url,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return NewsletterSubscribeResponse(**result)


@router.post("/newsletter/unsubscribe", response_model=NewsletterSubscribeResponse)
async def newsletter_unsubscribe(
    token: str = Query(..., min_length=20),
    reason: str | None = Query(None, max_length=500),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    ok = await unsubscribe_newsletter(apex_db, token=token, reason=reason)
    if not ok:
        return NewsletterSubscribeResponse(
            ok=False, message="Invalid unsubscribe token.", subscriber_id=None
        )
    return NewsletterSubscribeResponse(
        ok=True, message="You have been unsubscribed.", subscriber_id=None
    )


@router.post("/views", response_model=TrackViewResponse)
async def public_track_view(
    payload: TrackViewRequest,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    if request.headers.get("purpose") == "prefetch" or request.headers.get("sec-purpose", "").startswith("prefetch"):
        return TrackViewResponse(ok=True, counted=False)
    counted = await track_view(
        apex_db,
        path=payload.path,
        referrer=payload.referrer,
        language=payload.language,
        user_agent=request.headers.get("user-agent"),
        ip=get_client_ip(request),
        country_code=request.headers.get("cf-ipcountry") or request.headers.get("x-country-code"),
    )
    return TrackViewResponse(ok=True, counted=counted)
