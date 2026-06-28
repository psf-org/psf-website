from fastapi import APIRouter, Depends, Request, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.db.session import get_db
from app.api.deps import get_current_user, require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    AnnouncementListItem,
    AnnouncementListResponse,
    AnnouncementDetail,
    AnnouncementCreate,
    AnnouncementUpdate,
    AnnouncementStatusUpdate,
    PublicAnnouncement,
)
from app.services.announcements import (
    fetch_active_announcement,
    list_grouped,
    get_announcement,
    create_announcement,
    update_announcement,
    change_status,
    set_icon,
    delete_announcement,
)
from app.services.images import process_image, ImageException, ALLOWED_MIME
from app.services.rbac import get_user_privileges


# ============================================================
# PUBLIC router — no auth
# ============================================================
public_router = APIRouter(prefix="/public/announcements", tags=["public-announcements"])


@public_router.get("/active", response_model=PublicAnnouncement | None)
async def active(apex_db: AsyncSession = Depends(get_apex_db)):
    """Returns the single highest-priority active announcement, or 204 if none."""
    a = await fetch_active_announcement(apex_db)
    if a is None:
        from fastapi import Response

        return Response(status_code=204)
    return PublicAnnouncement.model_validate(a)


# ============================================================
# ADMIN router — requires announcement_manage
# ============================================================
admin_router = APIRouter(prefix="/content/announcements", tags=["admin-announcements"])


async def _is_super_admin(actor: Account) -> bool:
    return actor.role_code == "R01"


@admin_router.get("", response_model=AnnouncementListResponse)
async def list_view(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("announcement_manage")),
):
    grouped = await list_grouped(apex_db)
    return AnnouncementListResponse(
        items_active=[
            AnnouncementListItem.model_validate(a) for a in grouped["items_active"]
        ],
        items_scheduled=[
            AnnouncementListItem.model_validate(a) for a in grouped["items_scheduled"]
        ],
        items_draft=[
            AnnouncementListItem.model_validate(a) for a in grouped["items_draft"]
        ],
        items_hidden=[
            AnnouncementListItem.model_validate(a) for a in grouped["items_hidden"]
        ],
        items_archived=[
            AnnouncementListItem.model_validate(a) for a in grouped["items_archived"]
        ],
        total=grouped["total"],
    )


@admin_router.get("/{announcement_id}", response_model=AnnouncementDetail)
async def detail(
    announcement_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("announcement_manage")),
):
    a = await get_announcement(apex_db, announcement_id)
    if a.requires_super_admin and not await _is_super_admin(actor):
        raise HTTPException(status_code=403, detail="Super admin only.")
    return AnnouncementDetail.model_validate(a)


@admin_router.post("", response_model=AnnouncementDetail, status_code=201)
async def create(
    payload: AnnouncementCreate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("announcement_manage")),
):
    a = await create_announcement(
        apex_db,
        payload=payload,
        actor_id=actor.user_id,
        actor_name=actor.full_name,
        actor_is_super_admin=await _is_super_admin(actor),
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return AnnouncementDetail.model_validate(a)


@admin_router.patch("/{announcement_id}", response_model=AnnouncementDetail)
async def update(
    announcement_id: int,
    payload: AnnouncementUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("announcement_manage")),
):
    a = await update_announcement(
        apex_db,
        announcement_id=announcement_id,
        payload=payload,
        actor_id=actor.user_id,
        actor_is_super_admin=await _is_super_admin(actor),
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return AnnouncementDetail.model_validate(a)


@admin_router.post("/{announcement_id}/icon", response_model=AnnouncementDetail)
async def upload_icon(
    announcement_id: int,
    request: Request,
    file: UploadFile = File(...),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("announcement_manage")),
):
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(status_code=400, detail="Unsupported image MIME")
    file_bytes = await file.read()
    try:
        public_path, _, _, _ = process_image(
            file_bytes,
            kind=f"announcements/{announcement_id}",
            max_width=128,
            max_height=128,
        )
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))

    a = await set_icon(
        apex_db,
        announcement_id=announcement_id,
        icon_path=public_path,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return AnnouncementDetail.model_validate(a)


@admin_router.post("/{announcement_id}/status", response_model=AnnouncementDetail)
async def status_transition(
    announcement_id: int,
    payload: AnnouncementStatusUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("announcement_manage")),
):
    a = await change_status(
        apex_db,
        announcement_id=announcement_id,
        target=payload.target_status,
        actor_id=actor.user_id,
        actor_is_super_admin=await _is_super_admin(actor),
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return AnnouncementDetail.model_validate(a)


@admin_router.delete("/{announcement_id}", status_code=204)
async def delete(
    announcement_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("announcement_manage")),
):
    await delete_announcement(
        apex_db,
        announcement_id=announcement_id,
        actor_id=actor.user_id,
        actor_is_super_admin=await _is_super_admin(actor),
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None
