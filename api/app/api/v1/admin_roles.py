from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.deps import require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    PrivilegePublic,
    RoleListResponse,
    RoleListItem,
    RoleDetail,
    RoleCreate,
    RoleUpdate,
    RolePrivilegesReplace,
)
from app.services.admin_roles import (
    list_all_privileges,
    list_roles,
    get_role_with_privileges,
    create_role,
    update_role_metadata,
    replace_role_privileges,
    delete_role,
)


router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/privileges", response_model=list[PrivilegePublic])
async def all_privileges(
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("role_manage")),
):
    privs = await list_all_privileges(db)
    # Build PrivilegePublic explicitly — ORM has privilege_name/privilege_description,
    # schema needs privilege_code/name/description.
    return [
        PrivilegePublic(
            privilege_code=p.privilege_name,
            name=p.privilege_name,
            description=p.privilege_description or "",
            category=p.category or "general",
        )
        for p in privs
    ]


@router.get("/roles", response_model=RoleListResponse)
async def roles_list(
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("role_manage")),
):
    rows, total = await list_roles(db)
    return RoleListResponse(
        items=[RoleListItem.model_validate(r) for r in rows],
        total=total,
    )


@router.get("/roles/{role_code}", response_model=RoleDetail)
async def role_detail(
    role_code: str,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("role_manage")),
):
    data = await get_role_with_privileges(db, role_code.upper())
    return RoleDetail.model_validate(data)


@router.post("/roles", response_model=RoleDetail, status_code=201)
async def role_create(
    payload: RoleCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("role_manage")),
):
    role_code = await create_role(
        db,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    data = await get_role_with_privileges(db, role_code)
    return RoleDetail.model_validate(data)


@router.patch("/roles/{role_code}", response_model=RoleDetail)
async def role_update(
    role_code: str,
    payload: RoleUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("role_manage")),
):
    await update_role_metadata(
        db,
        role_code=role_code.upper(),
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    data = await get_role_with_privileges(db, role_code.upper())
    return RoleDetail.model_validate(data)


@router.put("/roles/{role_code}/privileges", response_model=RoleDetail)
async def role_replace_privileges(
    role_code: str,
    payload: RolePrivilegesReplace,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("role_manage")),
):
    data = await replace_role_privileges(
        db,
        role_code=role_code.upper(),
        new_privilege_codes=payload.privilege_codes,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return RoleDetail.model_validate(data)


@router.delete("/roles/{role_code}", status_code=204)
async def role_delete(
    role_code: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("role_manage")),
):
    await delete_role(
        db,
        role_code=role_code.upper(),
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None
