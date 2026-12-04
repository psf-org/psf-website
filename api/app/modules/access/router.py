from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy import text
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.engines import get_accounts_db
from app.models import Account
from app.modules.access import service as svc
from app.modules.rbac import ClientIP, CurrentUser, require_privilege
from app.services.audit import write_audit

admin = APIRouter(prefix="/admin/access", tags=["access-control"])
me = APIRouter(prefix="/me", tags=["me"])
Manager = Depends(require_privilege("access_manage"))
Reason = Field(min_length=5, max_length=500)


class RoleGrantIn(BaseModel):
    role_code: str = Field(min_length=2, max_length=5)
    starts_at: datetime | None = None
    expires_at: datetime
    reason: str = Reason


class PrivilegeGrantIn(BaseModel):
    privilege_name: str = Field(min_length=2, max_length=100)
    effect: Literal["grant", "revoke"] = "grant"
    scope: Literal["own", "department", "province", "all"] = "all"
    starts_at: datetime | None = None
    expires_at: datetime | None = None
    reason: str = Reason


class PrimaryRoleIn(BaseModel):
    role_code: str = Field(min_length=2, max_length=5)
    reason: str = Reason


class RevokeIn(BaseModel):
    reason: str = Reason


class MenuIn(BaseModel):
    menu_key: str = Field(min_length=2, max_length=60)
    visible: bool
    reason: str = Reason


async def _audit(actor: Account, action: str, entity: str, entity_id, data: dict, ip: str | None):
    await write_audit(user_id=actor.user_id, action_type=action, entity_type=entity, entity_id=str(entity_id),
                      after_state={k: str(v) if v is not None else None for k, v in data.items()}, ip_address=ip)


@me.get("/menu")
async def my_menu(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    # "preview": dashboard pages this user cannot open yet (the dashboard shows "not open yet" there)
    return {"groups": await svc.menu_for(db, user),
            "preview": sorted(svc.ITEMS[k].href for k in await svc.blocked_for(db, user))}


class RolloutIn(BaseModel):
    who: str = Field(pattern="^(everyone|hidden|departments)$")
    departments: list[str] = Field(default_factory=list, max_length=60)


@admin.get("/rollout")
async def rollout(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    if user.role_code != svc.SUPER_ADMIN:
        svc._fail(403, "Only a super admin can open or close dashboard pages")
    deps = (await db.execute(text(
        "SELECT department_code AS code, department_name AS name FROM departments ORDER BY department_name"))).mappings().all()
    return {"items": await svc.rollout_list(db), "departments": [dict(d) for d in deps]}


@admin.put("/rollout/{menu_key}")
async def set_rollout(menu_key: str, body: RolloutIn, ip: ClientIP, user: CurrentUser,
                      db: AsyncSession = Depends(get_accounts_db)):
    item = await svc.set_rollout(db, user, menu_key, **body.model_dump())
    await _audit(user, "menu_rollout_changed", "menu", menu_key, body.model_dump(), ip)
    return item


@admin.get("/users/{user_id}")
async def user_access(user_id: int, _: Account = Manager, db: AsyncSession = Depends(get_accounts_db)):
    return await svc.access_summary(db, user_id)


@admin.post("/users/{user_id}/role-grants", status_code=201)
async def add_role_grant(user_id: int, body: RoleGrantIn, ip: ClientIP, actor: Account = Manager,
                         db: AsyncSession = Depends(get_accounts_db)):
    g = await svc.grant_role(db, actor, user_id, **body.model_dump())
    await _audit(actor, "access_role_granted", "account", user_id, body.model_dump(), ip)
    return {"grant_id": g.grant_id}


@admin.post("/role-grants/{grant_id}/revoke")
async def revoke_role_grant(grant_id: int, body: RevokeIn, ip: ClientIP, actor: Account = Manager,
                            db: AsyncSession = Depends(get_accounts_db)):
    await svc.revoke_role_grant(db, actor, grant_id, body.reason)
    await _audit(actor, "access_role_grant_revoked", "user_role_grant", grant_id, body.model_dump(), ip)
    return {"ok": True}


@admin.post("/users/{user_id}/privilege-grants", status_code=201)
async def add_privilege_grant(user_id: int, body: PrivilegeGrantIn, ip: ClientIP, actor: Account = Manager,
                              db: AsyncSession = Depends(get_accounts_db)):
    g = await svc.grant_privilege(db, actor, user_id, **body.model_dump())
    await _audit(actor, "access_privilege_granted", "account", user_id, body.model_dump(), ip)
    return {"grant_id": g.user_privilege_id}


@admin.post("/privilege-grants/{grant_id}/revoke")
async def revoke_privilege_grant(grant_id: int, body: RevokeIn, ip: ClientIP, actor: Account = Manager,
                                 db: AsyncSession = Depends(get_accounts_db)):
    await svc.revoke_privilege_grant(db, actor, grant_id, body.reason)
    await _audit(actor, "access_privilege_grant_revoked", "user_privilege", grant_id, body.model_dump(), ip)
    return {"ok": True}


@admin.put("/users/{user_id}/primary-role")
async def set_primary_role(user_id: int, body: PrimaryRoleIn, ip: ClientIP, actor: Account = Manager,
                           db: AsyncSession = Depends(get_accounts_db)):
    acc = await svc.change_primary_role(db, actor, user_id, **body.model_dump())
    await _audit(actor, "access_primary_role_changed", "account", user_id, body.model_dump(), ip)
    return {"user_id": acc.user_id, "role_code": acc.role_code}


@admin.get("/history")
async def access_history(user_id: int | None = None, role_code: str | None = None,
                         limit: int = Query(100, ge=1, le=500), _: Account = Manager,
                         db: AsyncSession = Depends(get_accounts_db)):
    return {"items": await svc.history(db, user_id=user_id, role_code=role_code, limit=limit)}


@admin.get("/roles/{role_code}/menus")
async def role_menus(role_code: str, _: Account = Manager, db: AsyncSession = Depends(get_accounts_db)):
    return {"role_code": role_code, "items": await svc.role_menu_matrix(db, role_code)}


@admin.put("/roles/{role_code}/menus")
async def set_role_menu(role_code: str, body: MenuIn, ip: ClientIP, actor: Account = Manager,
                        db: AsyncSession = Depends(get_accounts_db)):
    items = await svc.set_role_menu(db, actor, role_code, **body.model_dump())
    await _audit(actor, "access_menu_changed", "role", role_code, body.model_dump(), ip)
    return {"role_code": role_code, "items": items}
