from fastapi import APIRouter, Depends, Request, Query, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.db.session import get_db
from app.api.deps import get_current_user, require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    GalleryListItem,
    GalleryListResponse,
    GalleryDetail,
    GalleryItemPublic,
    GalleryItemUpdate,
    GalleryCreate,
    GalleryUpdate,
    GalleryStatusUpdate,
)
from app.services.galleries import (
    list_galleries,
    get_gallery_with_items,
    create_gallery,
    update_gallery,
    add_items,
    update_item,
    delete_item,
    change_status,
    delete_gallery,
)
from app.services.images import process_image, ImageException, ALLOWED_MIME
from app.services.rbac import get_user_privileges

router = APIRouter(prefix="/content", tags=["content"])


@router.get("/galleries", response_model=GalleryListResponse)
async def list_view(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
    status: str | None = Query(None),
    q: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
):
    rows, total = await list_galleries(
        apex_db, status_filter=status, q=q, page=page, size=size
    )
    return GalleryListResponse(
        items=[GalleryListItem.model_validate(r) for r in rows],
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@router.get("/galleries/{gallery_id}", response_model=GalleryDetail)
async def detail(
    gallery_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
):
    g, items = await get_gallery_with_items(apex_db, gallery_id)
    d = {col.name: getattr(g, col.name) for col in g.__table__.columns}
    d["items"] = [GalleryItemPublic.model_validate(i) for i in items]
    return GalleryDetail.model_validate(d)


@router.post("/galleries", response_model=GalleryDetail, status_code=201)
async def create(
    payload: GalleryCreate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_create")),
):
    g = await create_gallery(
        apex_db,
        payload=payload,
        author_user_id=actor.user_id,
        author_name_cached=actor.full_name,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    d = {col.name: getattr(g, col.name) for col in g.__table__.columns}
    d["items"] = []
    return GalleryDetail.model_validate(d)


@router.patch("/galleries/{gallery_id}", response_model=GalleryDetail)
async def update(
    gallery_id: int,
    payload: GalleryUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    await update_gallery(
        apex_db,
        gallery_id=gallery_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    g, items = await get_gallery_with_items(apex_db, gallery_id)
    d = {col.name: getattr(g, col.name) for col in g.__table__.columns}
    d["items"] = [GalleryItemPublic.model_validate(i) for i in items]
    return GalleryDetail.model_validate(d)


@router.post("/galleries/{gallery_id}/items", response_model=GalleryDetail)
async def upload_items(
    gallery_id: int,
    request: Request,
    files: list[UploadFile] = File(...),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    """Bulk upload images as gallery items. Each becomes one row with auto-assigned display_order."""
    paths = []
    for f in files:
        if f.content_type not in ALLOWED_MIME:
            raise HTTPException(
                status_code=400, detail=f"Unsupported MIME for {f.filename}"
            )
        file_bytes = await f.read()
        try:
            public_path, _, _, _ = process_image(
                file_bytes,
                kind=f"galleries/{gallery_id}",
                max_width=1920,
                max_height=1920,
            )
        except ImageException as e:
            raise HTTPException(status_code=400, detail=f"{f.filename}: {e}")
        paths.append(public_path)

    await add_items(
        apex_db,
        gallery_id=gallery_id,
        image_paths=paths,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    g, items = await get_gallery_with_items(apex_db, gallery_id)
    d = {col.name: getattr(g, col.name) for col in g.__table__.columns}
    d["items"] = [GalleryItemPublic.model_validate(i) for i in items]
    return GalleryDetail.model_validate(d)


@router.patch("/galleries/items/{item_id}", response_model=GalleryItemPublic)
async def edit_item(
    item_id: int,
    payload: GalleryItemUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    item = await update_item(
        apex_db,
        item_id=item_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return GalleryItemPublic.model_validate(item)


@router.delete("/galleries/items/{item_id}", status_code=204)
async def remove_item(
    item_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    await delete_item(
        apex_db,
        item_id=item_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None


@router.post("/galleries/{gallery_id}/status", response_model=GalleryDetail)
async def status_transition(
    gallery_id: int,
    payload: GalleryStatusUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    privs = await get_user_privileges(db, actor.user_id)
    await change_status(
        apex_db,
        gallery_id=gallery_id,
        target=payload.target_status,
        actor_id=actor.user_id,
        actor_has_publish="post_publish" in privs,
        actor_has_delete="post_delete" in privs,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    g, items = await get_gallery_with_items(apex_db, gallery_id)
    d = {col.name: getattr(g, col.name) for col in g.__table__.columns}
    d["items"] = [GalleryItemPublic.model_validate(i) for i in items]
    return GalleryDetail.model_validate(d)


@router.delete("/galleries/{gallery_id}", status_code=204)
async def delete(
    gallery_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_delete")),
):
    await delete_gallery(
        apex_db,
        gallery_id=gallery_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None
