from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Account, Privilege, Role, RolePrivilege
from app.models.people import AccessChange, RoleMenu, UserPrivilege, UserRoleGrant
from app.core.config import settings
from app.modules.access.menu import ITEMS, REGISTRY, build_menu, preview_blocked
from app.modules.rbac.service import get_user_privileges, privilege_sources, resolve

MAX_TEMP = timedelta(days=366)


def now() -> datetime:
    return datetime.now(timezone.utc)


def _fail(code: int, msg: str):
    raise HTTPException(status_code=code, detail=msg)


async def _account(db: AsyncSession, user_id: int) -> Account:
    acc = await db.get(Account, user_id)
    if acc is None:
        _fail(404, "Staff member not found")
    return acc


async def _role(db: AsyncSession, code: str) -> Role:
    role = await db.get(Role, code)
    if role is None or not role.is_active:
        _fail(404, f"Role {code} not found or inactive")
    return role


async def _privilege(db: AsyncSession, name: str) -> Privilege:
    p = (await db.execute(select(Privilege).where(Privilege.privilege_name == name))).scalar_one_or_none()
    if p is None:
        _fail(404, f"Privilege {name} not found")
    return p


async def role_privilege_names(db: AsyncSession, role_code: str) -> set[str]:
    q = select(Privilege.privilege_name).join(RolePrivilege, RolePrivilege.privilege_id == Privilege.privilege_id)
    return set((await db.execute(q.where(RolePrivilege.role_code == role_code))).scalars().all())


async def _guard(db: AsyncSession, actor: Account, target: Account | None, needed: set[str]) -> None:
    if target is not None and target.user_id == actor.user_id:
        _fail(403, "You cannot change your own access")
    if actor.role_code == "R01":
        return
    missing = needed - await get_user_privileges(db, actor.user_id)
    if missing:
        _fail(403, f"You can only give access you hold yourself (missing: {', '.join(sorted(missing))})")


def _window(starts_at: datetime | None, expires_at: datetime | None, *, required: bool) -> tuple[datetime, datetime | None]:
    start = starts_at or now()
    if expires_at is None:
        if required:
            _fail(422, "A temporary role needs an end date")
        return start, None
    if expires_at <= max(start, now()):
        _fail(422, "The end date must be in the future and after the start")
    if expires_at - start > MAX_TEMP:
        _fail(422, "Temporary access can last at most one year")
    return start, expires_at


def _log(db: AsyncSession, **kw) -> None:
    db.add(AccessChange(**kw))


async def grant_role(db, actor, user_id, *, role_code, starts_at, expires_at, reason) -> UserRoleGrant:
    target = await _account(db, user_id)
    await _role(db, role_code)
    if role_code == target.role_code:
        _fail(409, "This is already the person's main role")
    await _guard(db, actor, target, await role_privilege_names(db, role_code))
    start, end = _window(starts_at, expires_at, required=True)
    g = UserRoleGrant(user_id=user_id, role_code=role_code, starts_at=start, expires_at=end, reason=reason,
                      granted_by_user_id=actor.user_id)
    db.add(g)
    _log(db, user_id=user_id, role_code=role_code, actor_user_id=actor.user_id, action="role_granted",
         new_value=role_code, reason=reason, expires_at=end)
    await db.commit()
    await db.refresh(g)
    return g


async def revoke_role_grant(db, actor, grant_id, reason) -> None:
    g = await db.get(UserRoleGrant, grant_id)
    if g is None or g.revoked_at is not None:
        _fail(404, "Active role grant not found")
    await _guard(db, actor, await _account(db, g.user_id), set())
    g.revoked_at, g.revoked_by_user_id = now(), actor.user_id
    _log(db, user_id=g.user_id, role_code=g.role_code, actor_user_id=actor.user_id, action="role_grant_revoked",
         old_value=g.role_code, reason=reason)
    await db.commit()


async def grant_privilege(db, actor, user_id, *, privilege_name, effect, scope, starts_at, expires_at, reason) -> UserPrivilege:
    target = await _account(db, user_id)
    p = await _privilege(db, privilege_name)
    await _guard(db, actor, target, {privilege_name} if effect == "grant" else set())
    start, end = _window(starts_at, expires_at, required=False)
    up = UserPrivilege(user_id=user_id, privilege_id=p.privilege_id, effect=effect, scope=scope, starts_at=start,
                       expires_at=end, reason=reason, granted_by_user_id=actor.user_id)
    db.add(up)
    _log(db, user_id=user_id, actor_user_id=actor.user_id, privilege_name=privilege_name, reason=reason, expires_at=end,
         action="privilege_granted" if effect == "grant" else "privilege_denied", new_value=f"{effect}:{scope}")
    await db.commit()
    await db.refresh(up)
    return up


async def revoke_privilege_grant(db, actor, grant_id, reason) -> None:
    up = await db.get(UserPrivilege, grant_id)
    if up is None or up.revoked_at is not None:
        _fail(404, "Active privilege grant not found")
    await _guard(db, actor, await _account(db, up.user_id), set())
    p = await db.get(Privilege, up.privilege_id)
    up.revoked_at, up.revoked_by_user_id = now(), actor.user_id
    _log(db, user_id=up.user_id, actor_user_id=actor.user_id, action="privilege_grant_revoked",
         privilege_name=p.privilege_name, old_value=f"{up.effect}:{up.scope}", reason=reason)
    await db.commit()


async def change_primary_role(db, actor, user_id, *, role_code, reason) -> Account:
    target = await _account(db, user_id)
    await _role(db, role_code)
    if target.role_code == role_code:
        _fail(409, "This is already the person's main role")
    await _guard(db, actor, target, await role_privilege_names(db, role_code))
    _log(db, user_id=user_id, actor_user_id=actor.user_id, action="role_changed", old_value=target.role_code,
         new_value=role_code, reason=reason)
    target.role_code = role_code
    target.updated_at = now()
    await db.commit()
    return target


async def access_summary(db: AsyncSession, user_id: int) -> dict:
    target = await _account(db, user_id)
    sources = await privilege_sources(db, user_id)
    effective, extra = resolve(sources)
    roles = (await db.execute(text(
        "SELECT g.grant_id, g.role_code, r.role_name, g.starts_at, g.expires_at, g.reason, g.revoked_at, g.created_at, "
        "b.full_name AS granted_by FROM user_role_grants g JOIN roles r USING (role_code) "
        "LEFT JOIN accounts b ON b.user_id = g.granted_by_user_id WHERE g.user_id = :u ORDER BY g.created_at DESC LIMIT 50"
    ), {"u": user_id})).mappings().all()
    privs = (await db.execute(text(
        "SELECT u.user_privilege_id AS grant_id, p.privilege_name, u.effect, u.scope, u.starts_at, u.expires_at, u.reason, "
        "u.revoked_at, u.created_at, b.full_name AS granted_by FROM user_privileges u JOIN privileges p USING (privilege_id) "
        "LEFT JOIN accounts b ON b.user_id = u.granted_by_user_id WHERE u.user_id = :u ORDER BY u.created_at DESC LIMIT 50"
    ), {"u": user_id})).mappings().all()
    t = now()

    def state(r):
        if r["revoked_at"]:
            return "revoked"
        if r["expires_at"] and r["expires_at"] <= t:
            return "expired"
        return "scheduled" if r["starts_at"] > t else "active"

    by_priv: dict[str, list[str]] = {}
    for s in sources:
        by_priv.setdefault(s["privilege_name"], []).append(f"{s['source']}:{s['via']}")
    return {
        "user_id": target.user_id,
        "full_name": target.full_name,
        "role_code": target.role_code,
        "effective": sorted(effective),
        "extra": sorted(extra),
        "sources": {k: sorted(set(v)) for k, v in sorted(by_priv.items())},
        "role_grants": [{**dict(r), "state": state(r)} for r in roles],
        "privilege_grants": [{**dict(r), "state": state(r)} for r in privs],
    }


async def history(db: AsyncSession, *, user_id: int | None, role_code: str | None, limit: int) -> list[dict]:
    q = (
        "SELECT c.change_id, c.user_id, t.full_name AS user_name, c.role_code, c.action, c.privilege_name, c.old_value, "
        "c.new_value, c.reason, c.expires_at, c.created_at, a.full_name AS actor_name FROM access_changes c "
        "LEFT JOIN accounts t ON t.user_id = c.user_id LEFT JOIN accounts a ON a.user_id = c.actor_user_id WHERE true"
    )
    params: dict = {"lim": limit}
    if user_id:
        q += " AND c.user_id = :u"
        params["u"] = user_id
    if role_code:
        q += " AND (c.role_code = :r OR c.old_value = :r OR c.new_value = :r)"
        params["r"] = role_code
    rows = (await db.execute(text(q + " ORDER BY c.created_at DESC, c.change_id DESC LIMIT :lim"), params)).mappings().all()
    return [dict(r) for r in rows]


async def hidden_menus(db: AsyncSession, role_code: str) -> set[str]:
    q = select(RoleMenu.menu_key).where(RoleMenu.role_code == role_code, RoleMenu.visible.is_(False))
    return set((await db.execute(q)).scalars().all())


SUPER_ADMIN = "R01"
NOT_IN_ROLLOUT = {"system.rollout", "system.console"}   # super-admin pages: never opened to others


async def rollout_rows(db: AsyncSession) -> dict[str, dict]:
    rows = (await db.execute(text(
        "SELECT r.menu_key, r.is_open, r.testers, r.departments, r.note, r.updated_at, a.full_name AS updated_by_name "
        "FROM menu_rollout r LEFT JOIN accounts a ON a.user_id = r.updated_by_user_id"))).mappings().all()
    return {r["menu_key"]: dict(r) for r in rows}


def _closed(key: str, rows: dict[str, dict]) -> bool:
    """Not open to everyone: the super admin's choice (Menu rollout page) or, when never set there, api/.env."""
    r = rows.get(key)
    return (not r["is_open"]) if r else key in settings.PREVIEW_MENU_ITEMS


def _who(key: str, rows: dict[str, dict]) -> str:
    """everyone | departments | hidden"""
    if not _closed(key, rows):
        return "everyone"
    r = rows.get(key)
    return "departments" if r and r["departments"] else "hidden"


async def blocked_for(db: AsyncSession, account: Account) -> set[str]:
    """Dashboard pages this person may not see yet. Super admins always see everything."""
    if account.role_code == SUPER_ADMIN:
        return set()
    rows = await rollout_rows(db)
    me = (account.username or "").lower()
    dept = (account.department_code or "").upper()
    env_testers = {u.lower() for u in settings.PREVIEW_USERS}
    out = set()
    for key in ITEMS:
        if key in NOT_IN_ROLLOUT or not _closed(key, rows):
            continue
        r = rows.get(key)
        if r and dept and dept in {d.upper() for d in r["departments"]}:
            continue
        testers = {t.lower() for t in r["testers"]} if r else env_testers
        if me not in testers:
            out.add(key)
    return out


async def rollout_list(db: AsyncSession) -> list[dict]:
    rows = await rollout_rows(db)
    groups = {g.key: g.label for g in REGISTRY}
    out = []
    for key, item in ITEMS.items():
        if key in NOT_IN_ROLLOUT:
            continue
        r = rows.get(key) or {}
        out.append({"key": key, "label": item.label, "href": item.href, "group": key.split(".")[0],
                    "group_label": groups.get(key.split(".")[0], ""), "who": _who(key, rows),
                    "is_open": not _closed(key, rows), "departments": list(r.get("departments") or []),
                    "updated_at": r.get("updated_at"), "updated_by_name": r.get("updated_by_name")})
    return out


async def set_rollout(db: AsyncSession, actor: Account, key: str, *, who: str, departments: list[str]) -> dict:
    """who: everyone | hidden | departments (with the department codes)."""
    if actor.role_code != SUPER_ADMIN:
        _fail(403, "Only a super admin can show or hide dashboard pages")
    if key not in ITEMS or key in NOT_IN_ROLLOUT:
        _fail(404, "Unknown page")
    if who not in ("everyone", "hidden", "departments"):
        _fail(422, "Choose: everyone, hidden or departments")
    codes = sorted({d.strip().upper() for d in departments if d and d.strip()}) if who == "departments" else []
    if who == "departments":
        if not codes:
            _fail(422, "Choose at least one department")
        known = set((await db.execute(text("SELECT upper(department_code) FROM departments"))).scalars().all())
        unknown = [c for c in codes if c not in known]
        if unknown:
            _fail(422, f"Unknown department: {', '.join(unknown)}")
    await db.execute(text(
        "INSERT INTO menu_rollout (menu_key, is_open, testers, departments, updated_by_user_id, updated_at) "
        "VALUES (:k, :o, '{}', :d, :u, now()) ON CONFLICT (menu_key) DO UPDATE SET is_open = EXCLUDED.is_open, "
        "testers = '{}', departments = EXCLUDED.departments, updated_by_user_id = EXCLUDED.updated_by_user_id, "
        "updated_at = now()"), {"k": key, "o": who == "everyone", "d": codes, "u": actor.user_id})
    _log(db, role_code=None, actor_user_id=actor.user_id, old_value="rollout", new_value=key,
         action="menu_shown" if who == "everyone" else "menu_hidden",
         reason=(who if who != "departments" else "departments: " + ", ".join(codes))[:500])
    await db.commit()
    return next(i for i in await rollout_list(db) if i["key"] == key)


async def menu_for(db: AsyncSession, account: Account) -> list[dict]:
    effective, extra = resolve(await privilege_sources(db, account.user_id))
    return build_menu(privileges=effective, extra=extra, role_code=account.role_code,
                      hidden=await hidden_menus(db, account.role_code), preview=await blocked_for(db, account))


async def role_menu_matrix(db: AsyncSession, role_code: str) -> list[dict]:
    await _role(db, role_code)
    privs = await role_privilege_names(db, role_code)
    hidden = await hidden_menus(db, role_code)
    out = []
    for key, item in ITEMS.items():
        has = (not item.any or bool(privs & set(item.any))) and (not item.role or item.role == role_code)
        out.append({"key": key, "label": item.label, "href": item.href, "group": key.split(".")[0],
                    "requires": list(item.any), "role_only": item.role, "has_access": has,
                    "visible": has and key not in hidden})
    return out


async def set_role_menu(db, actor, role_code, *, menu_key, visible, reason) -> list[dict]:
    item = ITEMS.get(menu_key)
    if item is None:
        _fail(404, "Unknown menu")
    await _role(db, role_code)
    if item.role and item.role != role_code:
        _fail(422, f"This menu is reserved for role {item.role}")
    await db.execute(delete(RoleMenu).where(RoleMenu.role_code == role_code, RoleMenu.menu_key == menu_key))
    if visible:
        privs = await role_privilege_names(db, role_code)
        if item.any and not privs & set(item.any):
            p = await _privilege(db, item.any[0])
            await _guard(db, actor, None, {p.privilege_name})
            db.add(RolePrivilege(role_code=role_code, privilege_id=p.privilege_id, granted_at=now(),
                                 granted_by_user_id=actor.user_id))
            _log(db, role_code=role_code, actor_user_id=actor.user_id, action="role_privilege_added",
                 privilege_name=p.privilege_name, reason=reason)
    else:
        db.add(RoleMenu(role_code=role_code, menu_key=menu_key, visible=False, updated_by_user_id=actor.user_id))
    _log(db, role_code=role_code, actor_user_id=actor.user_id, action="menu_shown" if visible else "menu_hidden",
         new_value=menu_key, reason=reason)
    await db.commit()
    return await role_menu_matrix(db, role_code)
