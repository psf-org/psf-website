from fastapi import (
    APIRouter,
    Depends,
    Request,
    Query,
    UploadFile,
    File,
    Form,
    HTTPException,
)
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.api.deps import require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    BannerListItem,
    BannerListResponse,
    BannerDetail,
    BannerUpdate,
    BannerReorderRequest,
    PublicBanner,
    PublicBannersResponse,
)
from app.services.banners import (
    list_banners,
    get_banner,
    create_banner,
    update_banner,
    replace_image,
    toggle_active,
    reorder_banner,
    delete_banner,
    list_public_banners,
)
from app.services.images import process_image, ImageException, ALLOWED_MIME

router = APIRouter(prefix="/content", tags=["content"])


@router.get("/banners", response_model=BannerListResponse)
async def list_view(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_create")),
    active_only: bool = Query(False),
):
    rows, total = await list_banners(apex_db, active_only=active_only)
    return BannerListResponse(
        items=[BannerListItem.model_validate(b) for b in rows],
        total=total,
    )


@router.get("/banners/{banner_id}", response_model=BannerDetail)
async def detail(
    banner_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_create")),
):
    return BannerDetail.model_validate(await get_banner(apex_db, banner_id))


@router.post("/banners", response_model=BannerDetail, status_code=201)
async def create(
    request: Request,
    image: UploadFile = File(...),
    title_en: str = Form(""),
    subtitle_en: str = Form(""),
    placement: str = Form("homepage_hero"),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_create")),
):
    if image.content_type not in ALLOWED_MIME:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported MIME. Allowed: {', '.join(sorted(ALLOWED_MIME))}",
        )
    file_bytes = await image.read()
    try:
        public_path, _, _, _ = process_image(
            file_bytes,
            kind="banners",
            max_width=2400,
            max_height=1350,
        )
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))

    b = await create_banner(
        apex_db,
        image_path=public_path,
        title_en=title_en,
        subtitle_en=subtitle_en,
        placement=placement,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return BannerDetail.model_validate(b)


@router.patch("/banners/{banner_id}", response_model=BannerDetail)
async def update(
    banner_id: int,
    payload: BannerUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    b = await update_banner(
        apex_db,
        banner_id=banner_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return BannerDetail.model_validate(b)


@router.post("/banners/{banner_id}/image", response_model=BannerDetail)
async def replace_banner_image(
    banner_id: int,
    request: Request,
    file: UploadFile = File(...),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported MIME. Allowed: {', '.join(sorted(ALLOWED_MIME))}",
        )
    file_bytes = await file.read()
    try:
        public_path, _, _, _ = process_image(
            file_bytes,
            kind=f"banners/{banner_id}",
            max_width=2400,
            max_height=1350,
        )
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))
    b = await replace_image(
        apex_db,
        banner_id=banner_id,
        image_path=public_path,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return BannerDetail.model_validate(b)


@router.post("/banners/{banner_id}/toggle", response_model=BannerDetail)
async def toggle(
    banner_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    b = await toggle_active(
        apex_db,
        banner_id=banner_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return BannerDetail.model_validate(b)


@router.post("/banners/{banner_id}/reorder", response_model=BannerListResponse)
async def reorder(
    banner_id: int,
    payload: BannerReorderRequest,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    rows = await reorder_banner(
        apex_db,
        banner_id=banner_id,
        direction=payload.direction,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return BannerListResponse(
        items=[BannerListItem.model_validate(b) for b in rows],
        total=len(rows),
    )


@router.delete("/banners/{banner_id}", status_code=204)
async def delete(
    banner_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_delete")),
):
    await delete_banner(
        apex_db,
        banner_id=banner_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None


# ==========================================================
# Public router — anonymous, read-only (web-apex carousel)
# ==========================================================

public_router = APIRouter(prefix="/public/banners", tags=["banners-public"])


@public_router.get("", response_model=PublicBannersResponse)
async def public_list(
    placement: str = Query("homepage_hero"),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    rows = await list_public_banners(apex_db, placement=placement)
    return PublicBannersResponse(
        items=[PublicBanner.model_validate(b) for b in rows],
        total=len(rows),
    )
