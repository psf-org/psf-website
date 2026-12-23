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
from app.schemas.events import EventSeriesIn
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


@router.get("/event-series")
async def series_admin_list(apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(get_current_user)):
    from app.services.event_series import list_series
    return {"items": await list_series(apex_db, public_only=False)}


@router.post("/event-series", status_code=201)
async def series_create(payload: EventSeriesIn, apex_db: AsyncSession = Depends(get_apex_db),
                        actor: Account = Depends(require_privilege("post_create"))):
    from app.services.event_series import save_series, series_dict
    return series_dict(await save_series(apex_db, payload.model_dump()))


@router.put("/event-series/{key}")
async def series_update(key: str, payload: EventSeriesIn, apex_db: AsyncSession = Depends(get_apex_db),
                        actor: Account = Depends(require_privilege("post_edit"))):
    from app.services.event_series import save_series, series_dict
    return series_dict(await save_series(apex_db, payload.model_dump(), key=key))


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


@router.post("/events/{event_id}/programme-image")
async def programme_image(
    event_id: int,
    file: UploadFile = File(...),
    actor: Account = Depends(require_privilege("post_edit")),
):
    """GUIDE-031-Fix2: a photo for one line of the line-up (artist, speaker, activity). Square-ish, max 800 px.
    Returns the path to put in programme[].image; the programme itself is saved with PATCH /events/{id}."""
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(status_code=400, detail=f"Unsupported image type. Allowed: {', '.join(sorted(ALLOWED_MIME))}")
    try:
        public_path, w, h, size = process_image(await file.read(), kind=f"events/{event_id}/lineup",
                                                max_width=800, max_height=800)
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"url": public_path, "width": w, "height": h, "size_bytes": size}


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
