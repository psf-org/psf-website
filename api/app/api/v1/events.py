from fastapi import APIRouter, Depends, Request, Query, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.db.session import get_db
from app.api.deps import get_current_user, require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    # Admin
    EventListItem,
    EventListResponse,
    EventDetail,
    EventCreate,
    EventUpdate,
    EventStatusUpdate,
    # Public
    PublicEventSummary,
    PublicEventDetail,
    PublicEventsResponse,
)
from app.services.events import (
    list_events,
    get_event,
    create_event,
    update_event,
    set_cover_image,
    change_status,
    delete_event,
    list_public_events,
    get_public_event_by_slug,
)
from app.services.images import process_image, ImageException, ALLOWED_MIME
from app.services.rbac import get_user_privileges


# ==========================================================
# Admin router — original /content/events endpoints
# ==========================================================

router = APIRouter(prefix="/content", tags=["content"])


@router.get("/events", response_model=EventListResponse)
async def list_view(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
    status: str | None = Query(None),
    timeframe: str | None = Query(None, description="upcoming | past"),
    q: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
):
    rows, total = await list_events(
        apex_db, status_filter=status, timeframe=timeframe, q=q, page=page, size=size
    )
    return EventListResponse(
        items=[EventListItem.model_validate(r) for r in rows],
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@router.get("/events/{event_id}", response_model=EventDetail)
async def detail(
    event_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
):
    return EventDetail.model_validate(await get_event(apex_db, event_id))


@router.post("/events", response_model=EventDetail, status_code=201)
async def create(
    payload: EventCreate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_create")),
):
    e = await create_event(
        apex_db,
        payload=payload,
        author_user_id=actor.user_id,
        author_name_cached=getattr(actor, "full_name", None)
        or getattr(actor, "email", None),
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return EventDetail.model_validate(e)


@router.patch("/events/{event_id}", response_model=EventDetail)
async def update(
    event_id: int,
    payload: EventUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    e = await update_event(
        apex_db,
        event_id=event_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return EventDetail.model_validate(e)


@router.post("/events/{event_id}/cover-image", response_model=EventDetail)
async def cover_image(
    event_id: int,
    request: Request,
    file: UploadFile = File(...),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type. Allowed: {', '.join(sorted(ALLOWED_MIME))}",
        )
    file_bytes = await file.read()
    try:
        public_path, _, _, _ = process_image(
            file_bytes,
            kind=f"events/{event_id}/cover",
            max_width=1920,
            max_height=1080,
        )
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))
    ev = await set_cover_image(
        apex_db,
        event_id=event_id,
        cover_path=public_path,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return EventDetail.model_validate(ev)


@router.post("/events/{event_id}/status", response_model=EventDetail)
async def status_transition(
    event_id: int,
    payload: EventStatusUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    privs = await get_user_privileges(db, actor.user_id)
    e = await change_status(
        apex_db,
        event_id=event_id,
        target=payload.target_status,
        actor_id=actor.user_id,
        actor_has_publish="post_publish" in privs,
        actor_has_delete="post_delete" in privs,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return EventDetail.model_validate(e)


@router.delete("/events/{event_id}", status_code=204)
async def delete(
    event_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_delete")),
):
    await delete_event(
        apex_db,
        event_id=event_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None


# ==========================================================
# Public router — new /public/events endpoints
# ==========================================================

public_router = APIRouter(prefix="/public/events", tags=["events-public"])


@public_router.get("", response_model=PublicEventsResponse)
async def public_list(
    status: str = Query("all", pattern="^(all|upcoming|past|featured)$"),
    event_type: str | None = Query(None),
    series: str | None = Query(None),
    featured: bool = Query(False),
    limit: int = Query(50, ge=1, le=200),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    items = await list_public_events(
        apex_db,
        status=status,
        event_type=event_type,
        series=series,
        featured_only=featured,
        limit=limit,
    )
    return PublicEventsResponse(
        items=[PublicEventSummary.model_validate(e) for e in items],
        total=len(items),
    )


@public_router.get("/{slug}", response_model=PublicEventDetail)
async def public_detail(
    slug: str,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    e = await get_public_event_by_slug(apex_db, slug)
    return PublicEventDetail.model_validate(e)
