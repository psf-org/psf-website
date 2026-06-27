from datetime import datetime, timezone
from sqlalchemy import select, func, delete as sql_delete
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status

from app.models import Role, Privilege, RolePrivilege, Account
from app.services.audit import write_audit


PROTECTED_ROLE_CODES = {
    "R01"
}  # super_admin can't be deleted or stripped of role_manage


def _now():
    return datetime.now(timezone.utc)


async def list_all_privileges(db: AsyncSession) -> list[Privilege]:
    rows = (
        (
            await db.execute(
                select(Privilege).order_by(
                    Privilege.category.asc(), Privilege.privilege_code.asc()
                )
            )
        )
        .scalars()
        .all()
    )
    return list(rows)


async def list_roles(db: AsyncSession) -> tuple[list[dict], int]:
    # Roles with aggregate counts
    priv_count_sq = (
        select(
            RolePrivilege.role_code,
            func.count(RolePrivilege.privilege_code).label("priv_count"),
        ).group_by(RolePrivilege.role_code)
    ).subquery()
    staff_count_sq = (
        select(
            Account.role_code, func.count(Account.user_id).label("staff_count")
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
                "name": role.name,
                "description": role.description,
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

    # All privileges + flag whether this role has each
    assigned_codes = set(
        (
            await db.execute(
                select(RolePrivilege.privilege_code).where(
                    RolePrivilege.role_code == role_code
                )
            )
        )
        .scalars()
        .all()
    )

    all_privs = await list_all_privileges(db)

    staff_count = (
        await db.execute(
            select(func.count(Account.user_id)).where(Account.role_code == role_code)
        )
    ).scalar_one()

    return {
        "role_code": role.role_code,
        "name": role.name,
        "description": role.description,
        "is_protected": role.role_code in PROTECTED_ROLE_CODES,
        "staff_count": staff_count,
        "privileges": [
            {
                "privilege_code": p.privilege_code,
                "name": p.name,
                "description": p.description,
                "category": getattr(p, "category", "general"),
                "is_assigned": p.privilege_code in assigned_codes,
            }
            for p in all_privs
        ],
    }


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

    # Validate all privilege codes exist
    if payload.privilege_codes:
        found = (
            (
                await db.execute(
                    select(Privilege.privilege_code).where(
                        Privilege.privilege_code.in_(payload.privilege_codes)
                    )
                )
            )
            .scalars()
            .all()
        )
        missing = set(payload.privilege_codes) - set(found)
        if missing:
            raise HTTPException(
                status_code=400, detail=f"Unknown privileges: {sorted(missing)}"
            )

    role = Role(
        role_code=payload.role_code,
        name=payload.name,
        description=payload.description or "",
    )
    db.add(role)
    await db.flush()

    for pc in payload.privilege_codes:
        db.add(RolePrivilege(role_code=payload.role_code, privilege_code=pc))

    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="role_created",
        entity_type="role",
        entity_id=payload.role_code,
        after_state={
            "name": payload.name,
            "privileges": sorted(payload.privilege_codes),
        },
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
    before = {k: getattr(role, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(role, k, v)
    await db.commit()
    await db.refresh(role)

    await write_audit(
        user_id=actor_id,
        action_type="role_updated",
        entity_type="role",
        entity_id=role_code,
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in updates.items()},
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

    # Validate all privilege codes
    found = (
        (
            await db.execute(
                select(Privilege.privilege_code).where(
                    Privilege.privilege_code.in_(new_privilege_codes)
                )
            )
        )
        .scalars()
        .all()
        if new_privilege_codes
        else []
    )
    missing = set(new_privilege_codes) - set(found)
    if missing:
        raise HTTPException(
            status_code=400, detail=f"Unknown privileges: {sorted(missing)}"
        )

    # Safety: super_admin must keep role_manage (otherwise nobody can unlock it)
    if role_code in PROTECTED_ROLE_CODES and "role_manage" not in new_privilege_codes:
        raise HTTPException(
            status_code=400,
            detail=f"Role {role_code} is protected — cannot remove role_manage privilege "
            f"(it would lock out role administration permanently).",
        )

    # Snapshot current privileges for audit
    current_codes = set(
        (
            await db.execute(
                select(RolePrivilege.privilege_code).where(
                    RolePrivilege.role_code == role_code
                )
            )
        )
        .scalars()
        .all()
    )
    target_codes = set(new_privilege_codes)

    added = target_codes - current_codes
    removed = current_codes - target_codes

    if not added and not removed:
        return await get_role_with_privileges(db, role_code)

    # Replace: delete all current, insert all target
    await db.execute(
        sql_delete(RolePrivilege).where(RolePrivilege.role_code == role_code)
    )
    for pc in target_codes:
        db.add(RolePrivilege(role_code=role_code, privilege_code=pc))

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

    # Refuse if any staff member has this role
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

    # Delete role_privileges rows then the role
    await db.execute(
        sql_delete(RolePrivilege).where(RolePrivilege.role_code == role_code)
    )
    snapshot = {"role_code": role.role_code, "name": role.name}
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
