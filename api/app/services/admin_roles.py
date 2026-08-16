from datetime import datetime, timezone
from sqlalchemy import select, func, delete as sql_delete
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.models import Role, Privilege, RolePrivilege, Account
from app.services.audit import write_audit


PROTECTED_ROLE_CODES = {"R01"}


def _now() -> datetime:
    return datetime.now(timezone.utc)


# --------------------------------------------------------------------
# Defensive attribute helpers — tolerate Role schema naming variants
# without crashing. _get_attr_any returns the first attribute that
# exists on the object; _set_attr_any sets the first one that exists.
# --------------------------------------------------------------------


def _get_attr_any(obj, *candidates, default=None):
    for attr in candidates:
        if hasattr(obj, attr):
            return getattr(obj, attr)
    return default


def _set_attr_any(obj, value, *candidates) -> bool:
    for attr in candidates:
        if hasattr(obj, attr):
            setattr(obj, attr, value)
            return True
    return False


def _role_name(role) -> str:
    return _get_attr_any(role, "role_name", "name", default="") or ""


def _role_description(role) -> str:
    return (
        _get_attr_any(role, "role_description", "description", "role_desc", default="")
        or ""
    )


def _set_role_name(role, value) -> None:
    _set_attr_any(role, value, "role_name", "name")


def _set_role_description(role, value) -> None:
    _set_attr_any(role, value, "role_description", "description", "role_desc")


# --------------------------------------------------------------------
# Privilege lookups (uses privilege_name as code, privilege_id as FK)
# --------------------------------------------------------------------


async def list_all_privileges(db: AsyncSession) -> list[Privilege]:
    rows = (
        (
            await db.execute(
                select(Privilege).order_by(
                    Privilege.category.asc(), Privilege.privilege_name.asc()
                )
            )
        )
        .scalars()
        .all()
    )
    return list(rows)


async def _resolve_codes_to_ids(
    db: AsyncSession, codes: list[str]
) -> tuple[dict[str, int], list[str]]:
    if not codes:
        return {}, []
    rows = (
        await db.execute(
            select(Privilege.privilege_name, Privilege.privilege_id).where(
                Privilege.privilege_name.in_(codes)
            )
        )
    ).all()
    found = {name: pid for name, pid in rows}
    missing = [c for c in codes if c not in found]
    return found, missing


async def _current_role_codes(db: AsyncSession, role_code: str) -> set[str]:
    rows = (
        (
            await db.execute(
                select(Privilege.privilege_name)
                .join(
                    RolePrivilege, RolePrivilege.privilege_id == Privilege.privilege_id
                )
                .where(RolePrivilege.role_code == role_code)
            )
        )
        .scalars()
        .all()
    )
    return set(rows)


# --------------------------------------------------------------------
# Listing / detail
# --------------------------------------------------------------------


async def list_roles(db: AsyncSession) -> tuple[list[dict], int]:
    priv_count_sq = (
        select(
            RolePrivilege.role_code,
            func.count(RolePrivilege.privilege_id).label("priv_count"),
        ).group_by(RolePrivilege.role_code)
    ).subquery()

    staff_count_sq = (
        select(
            Account.role_code,
            func.count(Account.user_id).label("staff_count"),
        ).group_by(Account.role_code)
    ).subquery()

    stmt = (
        select(
            Role,
            func.coalesce(priv_count_sq.c.priv_count, 0).label("priv_count"),
            func.coalesce(staff_count_sq.c.staff_count, 0).label("staff_count"),
        )
        .outerjoin(priv_count_sq, priv_count_sq.c.role_code == Role.role_code)
        .outerjoin(staff_count_sq, staff_count_sq.c.role_code == Role.role_code)
        .order_by(Role.role_code.asc())
    )
    rows = (await db.execute(stmt)).all()

    items = []
    for role, priv_count, staff_count in rows:
        items.append(
            {
                "role_code": role.role_code,
                "name": _role_name(role),
                "description": _role_description(role),
                "privilege_count": priv_count or 0,
                "staff_count": staff_count or 0,
                "is_protected": role.role_code in PROTECTED_ROLE_CODES,
            }
        )
    return items, len(items)


async def get_role_with_privileges(db: AsyncSession, role_code: str) -> dict:
    role = (
        await db.execute(select(Role).where(Role.role_code == role_code))
    ).scalar_one_or_none()
    if role is None:
        raise HTTPException(status_code=404, detail=f"Role {role_code} not found")

    assigned_codes = await _current_role_codes(db, role_code)
    all_privs = await list_all_privileges(db)

    staff_count = (
        await db.execute(
            select(func.count(Account.user_id)).where(Account.role_code == role_code)
        )
    ).scalar_one()

    return {
        "role_code": role.role_code,
        "name": _role_name(role),
        "description": _role_description(role),
        "is_protected": role.role_code in PROTECTED_ROLE_CODES,
        "staff_count": staff_count,
        "privileges": [
            {
                "privilege_code": p.privilege_name,
                "name": p.privilege_name,
                "description": p.privilege_description or "",
                "category": p.category or "general",
                "is_assigned": p.privilege_name in assigned_codes,
            }
            for p in all_privs
        ],
    }


# --------------------------------------------------------------------
# Create / Update / Delete — use _set_attr_any to avoid Role(__init__)
# blowing up on unknown kwargs
# --------------------------------------------------------------------


async def create_role(
    db: AsyncSession,
    *,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> str:
    existing = (
        await db.execute(select(Role).where(Role.role_code == payload.role_code))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409, detail=f"Role {payload.role_code} already exists"
        )

    code_to_id, missing = await _resolve_codes_to_ids(db, payload.privilege_codes)
    if missing:
        raise HTTPException(
            status_code=400, detail=f"Unknown privileges: {sorted(missing)}"
        )

    # Construct Role with ONLY the PK in __init__, then set other attrs defensively
    # so we don't crash if the Role model doesn't have role_description/description/etc.
    now_ts = _now()
    role = Role(role_code=payload.role_code)
    _set_role_name(role, payload.name)
    _set_role_description(role, payload.description or "")
    _set_attr_any(role, False, "is_system_role")
    _set_attr_any(role, now_ts, "created_at")
    db.add(role)
    await db.flush()

    for pid in code_to_id.values():
        rp = RolePrivilege(
            role_code=payload.role_code,
            privilege_id=pid,
            granted_at=now_ts,
            granted_by_user_id=actor_id,
        )
        db.add(rp)

    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="role_created",
        entity_type="role",
        entity_id=payload.role_code,
        after_state={"name": payload.name, "privileges": sorted(code_to_id.keys())},
        ip_address=ip,
        user_agent=user_agent,
    )
    return payload.role_code


async def update_role_metadata(
    db: AsyncSession,
    *,
    role_code: str,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Role:
    role = (
        await db.execute(select(Role).where(Role.role_code == role_code))
    ).scalar_one_or_none()
    if role is None:
        raise HTTPException(status_code=404, detail=f"Role {role_code} not found")

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return role

    before = {"name": _role_name(role), "description": _role_description(role)}
    after = dict(before)

    if "name" in updates:
        _set_role_name(role, updates["name"])
        after["name"] = updates["name"]
    if "description" in updates:
        _set_role_description(role, updates["description"])
        after["description"] = updates["description"]

    await db.commit()
    await db.refresh(role)

    await write_audit(
        user_id=actor_id,
        action_type="role_updated",
        entity_type="role",
        entity_id=role_code,
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in after.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return role


async def replace_role_privileges(
    db: AsyncSession,
    *,
    role_code: str,
    new_privilege_codes: list[str],
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> dict:
    role = (
        await db.execute(select(Role).where(Role.role_code == role_code))
    ).scalar_one_or_none()
    if role is None:
        raise HTTPException(status_code=404, detail=f"Role {role_code} not found")

    code_to_id, missing = await _resolve_codes_to_ids(db, new_privilege_codes)
    if missing:
        raise HTTPException(
            status_code=400, detail=f"Unknown privileges: {sorted(missing)}"
        )

    if role_code in PROTECTED_ROLE_CODES and "role_manage" not in code_to_id:
        raise HTTPException(
            status_code=400,
            detail=f"Role {role_code} is protected — cannot remove role_manage "
            f"(it would lock out role administration permanently).",
        )

    current_codes = await _current_role_codes(db, role_code)
    target_codes = set(code_to_id.keys())
    added = target_codes - current_codes
    removed = current_codes - target_codes

    if not added and not removed:
        return await get_role_with_privileges(db, role_code)

    await db.execute(
        sql_delete(RolePrivilege).where(RolePrivilege.role_code == role_code)
    )
    now_ts = _now()
    for pid in code_to_id.values():
        rp = RolePrivilege(
            role_code=role_code,
            privilege_id=pid,
            granted_at=now_ts,
            granted_by_user_id=actor_id,
        )
        db.add(rp)

    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="role_privileges_updated",
        entity_type="role",
        entity_id=role_code,
        before_state={"privileges": sorted(current_codes)},
        after_state={"privileges": sorted(target_codes)},
        extra_metadata={"added": sorted(added), "removed": sorted(removed)},
        ip_address=ip,
        user_agent=user_agent,
    )
    return await get_role_with_privileges(db, role_code)


async def delete_role(
    db: AsyncSession,
    *,
    role_code: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    if role_code in PROTECTED_ROLE_CODES:
        raise HTTPException(
            status_code=400, detail=f"Role {role_code} is protected — cannot be deleted"
        )

    role = (
        await db.execute(select(Role).where(Role.role_code == role_code))
    ).scalar_one_or_none()
    if role is None:
        raise HTTPException(status_code=404, detail=f"Role {role_code} not found")

    staff_count = (
        await db.execute(
            select(func.count(Account.user_id)).where(Account.role_code == role_code)
        )
    ).scalar_one()
    if staff_count > 0:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete {role_code}: {staff_count} staff member(s) currently have this role. "
            f"Reassign them first.",
        )

    await db.execute(
        sql_delete(RolePrivilege).where(RolePrivilege.role_code == role_code)
    )
    snapshot = {"role_code": role.role_code, "name": _role_name(role)}
    await db.delete(role)
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="role_deleted",
        entity_type="role",
        entity_id=role_code,
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )
