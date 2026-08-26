from datetime import date as _date

from fastapi import APIRouter, Depends, Request, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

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
from app.services.staff_lifecycle import (
    change_join_date,
    resign_staff,
    rotate_staff,
)

router = APIRouter(prefix="/staff", tags=["staff"])


# ===========================================================================
# LIST
# ===========================================================================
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


# ===========================================================================
# DETAIL
# ===========================================================================
@router.get("/{user_id}", response_model=StaffDetailResponse)
async def get_staff_detail(
    user_id: int,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    account = await get_staff(db, user_id)
    return StaffDetailResponse.model_validate(account)


# ===========================================================================
# CREATE
# ===========================================================================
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


# ===========================================================================
# UPDATE (identity, role/dept/position, join_date, public flags)
# ===========================================================================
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


# ===========================================================================
# JOIN DATE (dedicated endpoint; also alignable via update)
# ===========================================================================
class JoinDateRequest(BaseModel):
    join_date: _date


@router.post("/{user_id}/join-date", response_model=StaffDetailResponse)
async def set_join_date(
    user_id: int,
    payload: JoinDateRequest,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    account = await change_join_date(
        db,
        user_id=user_id,
        new_join_date=payload.join_date,
        actor_id=actor.user_id,
    )
    return StaffDetailResponse.model_validate(account)


# ===========================================================================
# ROTATE / REASSIGN (position/department/role with timeline chaining)
# ===========================================================================
class RotateRequest(BaseModel):
    position_code: str | None = None
    department_code: str | None = None
    role_code: str | None = None
    reason: str = "rotation"
    start_date: _date | None = None


@router.post("/{user_id}/rotate", response_model=StaffDetailResponse)
async def rotate(
    user_id: int,
    payload: RotateRequest,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    account = await rotate_staff(
        db,
        user_id=user_id,
        position_code=payload.position_code,
        department_code=payload.department_code,
        role_code=payload.role_code,
        actor_id=actor.user_id,
        reason=payload.reason,
        start_date=payload.start_date,
    )
    return StaffDetailResponse.model_validate(account)


# ===========================================================================
# RESIGN / DEPART (close timeline, hide publicly, optionally deactivate)
# ===========================================================================
class ResignRequest(BaseModel):
    end_date: _date | None = None
    reason: str = "resignation"
    deactivate_account: bool = True


@router.post("/{user_id}/resign", response_model=StaffDetailResponse)
async def resign(
    user_id: int,
    payload: ResignRequest,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("user_manage")),
):
    account = await resign_staff(
        db,
        user_id=user_id,
        actor_id=actor.user_id,
        end_date=payload.end_date,
        reason=payload.reason,
        deactivate_account=payload.deactivate_account,
    )
    return StaffDetailResponse.model_validate(account)


# ===========================================================================
# DEACTIVATE / REACTIVATE
# ===========================================================================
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


# ===========================================================================
# RESET PASSWORD
# ===========================================================================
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
