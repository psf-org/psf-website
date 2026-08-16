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
from app.api.deps import get_current_user, require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    PartnerListItem,
    PartnerListResponse,
    PartnerDetail,
    PartnerUpdate,
)
from app.services.partners import (
    list_partners,
    get_partner,
    create_partner,
    update_partner,
    replace_logo,
    delete_partner,
)
from app.services.images import process_image, ImageException, ALLOWED_MIME

router = APIRouter(prefix="/content", tags=["content"])


@router.get("/partners", response_model=PartnerListResponse)
async def list_view(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
    category: str | None = Query(None),
    active_only: bool = Query(False),
):
    rows, total = await list_partners(
        apex_db, category=category, active_only=active_only
    )
    return PartnerListResponse(
        items=[PartnerListItem.model_validate(p) for p in rows],
        total=total,
    )


@router.get("/partners/{partner_id}", response_model=PartnerDetail)
async def detail(
    partner_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
):
    return PartnerDetail.model_validate(await get_partner(apex_db, partner_id))


@router.post("/partners", response_model=PartnerDetail, status_code=201)
async def create(
    request: Request,
    name: str = Form(...),
    slug: str = Form(...),
    category: str = Form("standard"),
    logo: UploadFile | None = File(None),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_create")),
):
    logo_path = None
    if logo is not None and logo.filename:
        if logo.content_type not in ALLOWED_MIME:
            raise HTTPException(status_code=400, detail="Unsupported logo MIME")
        file_bytes = await logo.read()
        try:
            logo_path, _, _, _ = process_image(
                file_bytes,
                kind="partners",
                max_width=600,
                max_height=400,
            )
        except ImageException as e:
            raise HTTPException(status_code=400, detail=str(e))

    p = await create_partner(
        apex_db,
        name=name,
        slug=slug,
        logo_path=logo_path,
        category=category,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return PartnerDetail.model_validate(p)


@router.patch("/partners/{partner_id}", response_model=PartnerDetail)
async def update(
    partner_id: int,
    payload: PartnerUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    p = await update_partner(
        apex_db,
        partner_id=partner_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return PartnerDetail.model_validate(p)


@router.post("/partners/{partner_id}/logo", response_model=PartnerDetail)
async def upload_logo(
    partner_id: int,
    request: Request,
    file: UploadFile = File(...),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(status_code=400, detail="Image required")
    file_bytes = await file.read()
    try:
        public_path, _, _, _ = process_image(
            file_bytes,
            kind=f"partners/{partner_id}",
            max_width=600,
            max_height=400,
        )
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))
    p = await replace_logo(
        apex_db,
        partner_id=partner_id,
        logo_path=public_path,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return PartnerDetail.model_validate(p)


@router.delete("/partners/{partner_id}", status_code=204)
async def delete(
    partner_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_delete")),
):
    await delete_partner(
        apex_db,
        partner_id=partner_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None
