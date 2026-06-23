from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.deps import require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    DepartmentPublic,
    DepartmentCreate,
    DepartmentUpdate,
    PositionPublic,
    PositionCreate,
    PositionUpdate,
)
from app.services.reference import (
    list_departments,
    get_department,
    create_department,
    update_department,
    toggle_department_active,
    list_positions,
    get_position,
    create_position,
    update_position,
    toggle_position_status,
)

router_dept = APIRouter(prefix="/departments", tags=["departments"])
router_pos = APIRouter(prefix="/positions", tags=["positions"])


# Departments


@router_dept.get("", response_model=list[DepartmentPublic])
async def get_all_departments(
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    return [DepartmentPublic.model_validate(d) for d in await list_departments(db)]


@router_dept.get("/{code}", response_model=DepartmentPublic)
async def get_one_department(
    code: str,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    return DepartmentPublic.model_validate(await get_department(db, code))


@router_dept.post("", response_model=DepartmentPublic, status_code=201)
async def post_department(
    payload: DepartmentCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    row = await create_department(
        db,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        ua=request.headers.get("user-agent"),
    )
    return DepartmentPublic.model_validate(row)


@router_dept.patch("/{code}", response_model=DepartmentPublic)
async def patch_department(
    code: str,
    payload: DepartmentUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    row = await update_department(
        db,
        code=code,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        ua=request.headers.get("user-agent"),
    )
    return DepartmentPublic.model_validate(row)


@router_dept.post("/{code}/toggle", response_model=DepartmentPublic)
async def toggle_department(
    code: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    row = await toggle_department_active(
        db,
        code=code,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        ua=request.headers.get("user-agent"),
    )
    return DepartmentPublic.model_validate(row)


# Positions


@router_pos.get("", response_model=list[PositionPublic])
async def get_all_positions(
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
    status: str | None = Query(None, alias="status"),
):
    return [
        PositionPublic.model_validate(p)
        for p in await list_positions(db, status_filter=status)
    ]


@router_pos.get("/{code}", response_model=PositionPublic)
async def get_one_position(
    code: str,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    return PositionPublic.model_validate(await get_position(db, code))


@router_pos.post("", response_model=PositionPublic, status_code=201)
async def post_position(
    payload: PositionCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    row = await create_position(
        db,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        ua=request.headers.get("user-agent"),
    )
    return PositionPublic.model_validate(row)


@router_pos.patch("/{code}", response_model=PositionPublic)
async def patch_position(
    code: str,
    payload: PositionUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    row = await update_position(
        db,
        code=code,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        ua=request.headers.get("user-agent"),
    )
    return PositionPublic.model_validate(row)


@router_pos.post("/{code}/toggle", response_model=PositionPublic)
async def toggle_position(
    code: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("position_manage")),
):
    row = await toggle_position_status(
        db,
        code=code,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        ua=request.headers.get("user-agent"),
    )
    return PositionPublic.model_validate(row)
