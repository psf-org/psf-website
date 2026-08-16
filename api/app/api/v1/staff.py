from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel


from app.db.session import get_db
from app.api.deps import require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    StaffListItem,
    StaffListResponse,
    StaffCreate,
    StaffUpdate,
    StaffDetailResponse,
    StaffCreateResponse,
    PasswordResetResponse,
)
from app.services.staff import (
    list_staff,
    get_staff,
    create_staff,
    update_staff,
    deactivate_staff,
    reactivate_staff,
    reset_staff_password,
)

router = APIRouter(prefix="/staff", tags=["staff"])


@router.get("", response_model=StaffListResponse)
async def get_staff_list(
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
    status: str | None = Query(None, alias="status"),
    role: str | None = None,
    department: str | None = None,
    q: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
):
    rows, total = await list_staff(
        db,
        status_filter=status,
        role_filter=role,
        department_filter=department,
        q=q,
        page=page,
        size=size,
    )
    return StaffListResponse(
        items=[StaffListItem.model_validate(r) for r in rows],
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@router.get("/{user_id}", response_model=StaffDetailResponse)
async def get_staff_detail(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    account = await get_staff(db, user_id)
    return StaffDetailResponse.model_validate(account)


@router.post("", response_model=StaffCreateResponse, status_code=201)
async def create_new_staff(
    payload: StaffCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    account, raw_pwd = await create_staff(
        db,
        payload=payload,
        actor_id=actor.user_id,
        ip=ip,
        user_agent=ua,
    )
    return StaffCreateResponse(
        user_id=account.user_id,
        username=account.username,
        email=account.email,
        initial_password=raw_pwd,
    )


@router.patch("/{user_id}", response_model=StaffDetailResponse)
async def update_existing_staff(
    user_id: int,
    payload: StaffUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    account = await update_staff(
        db,
        user_id=user_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=ip,
        user_agent=ua,
    )
    return StaffDetailResponse.model_validate(account)


class DeactivateRequest(BaseModel):
    reason: str | None = None


@router.post("/{user_id}/deactivate", response_model=StaffDetailResponse)
async def deactivate(
    user_id: int,
    request: Request,
    payload: DeactivateRequest = DeactivateRequest(),
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    account = await deactivate_staff(
        db,
        user_id=user_id,
        actor_id=actor.user_id,
        reason=payload.reason,
        ip=ip,
        user_agent=ua,
    )
    return StaffDetailResponse.model_validate(account)


@router.post("/{user_id}/reactivate", response_model=StaffDetailResponse)
async def reactivate(
    user_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    account = await reactivate_staff(
        db,
        user_id=user_id,
        actor_id=actor.user_id,
        ip=ip,
        user_agent=ua,
    )
    return StaffDetailResponse.model_validate(account)


@router.post("/{user_id}/reset-password", response_model=PasswordResetResponse)
async def reset_password(
    user_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    new_pwd = await reset_staff_password(
        db,
        user_id=user_id,
        actor_id=actor.user_id,
        ip=ip,
        user_agent=ua,
    )
    return PasswordResetResponse(new_temporary_password=new_pwd)
