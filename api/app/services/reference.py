from datetime import datetime, timezone
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status

from app.models import Department, Position
from app.services.audit import write_audit


def _now() -> datetime:
    return datetime.now(timezone.utc)


# Departments


async def list_departments(db: AsyncSession) -> list[Department]:
    rows = (
        (
            await db.execute(
                select(Department).order_by(
                    Department.display_order, Department.department_code
                )
            )
        )
        .scalars()
        .all()
    )
    return list(rows)


async def get_department(db: AsyncSession, code: str) -> Department:
    row = (
        await db.execute(
            select(Department).where(Department.department_code == code.upper())
        )
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Department not found"
        )
    return row


async def create_department(
    db: AsyncSession, *, payload, actor_id: int, ip: str | None, ua: str | None
) -> Department:
    existing = (
        await db.execute(
            select(Department).where(
                Department.department_code == payload.department_code
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Department {payload.department_code} already exists",
        )

    row = Department(
        department_code=payload.department_code,
        department_name=payload.department_name,
        department_acronym=payload.department_acronym,
        is_active=True,
        display_order=payload.display_order,
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(row)
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="department_created",
        entity_type="department",
        entity_id=row.department_code,
        after_state={"name": row.department_name, "acronym": row.department_acronym},
        ip_address=ip,
        user_agent=ua,
    )
    return row


async def update_department(
    db: AsyncSession,
    *,
    code: str,
    payload,
    actor_id: int,
    ip: str | None,
    ua: str | None,
) -> Department:
    row = await get_department(db, code)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return row

    before = {k: getattr(row, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(row, k, v)
    row.updated_at = _now()
    await db.commit()

    after = {k: getattr(row, k) for k in updates.keys()}
    await write_audit(
        user_id=actor_id,
        action_type="department_updated",
        entity_type="department",
        entity_id=row.department_code,
        before_state={k: str(v) for k, v in before.items()},
        after_state={k: str(v) for k, v in after.items()},
        ip_address=ip,
        user_agent=ua,
    )
    return row


async def toggle_department_active(
    db: AsyncSession, *, code: str, actor_id: int, ip: str | None, ua: str | None
) -> Department:
    row = await get_department(db, code)
    before_active = row.is_active
    row.is_active = not row.is_active
    row.updated_at = _now()
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="department_toggled",
        entity_type="department",
        entity_id=row.department_code,
        before_state={"is_active": before_active},
        after_state={"is_active": row.is_active},
        ip_address=ip,
        user_agent=ua,
    )
    return row


# Positions


async def list_positions(
    db: AsyncSession, *, status_filter: str | None = None
) -> list[Position]:
    stmt = select(Position).order_by(
        Position.hierarchy_level, Position.display_order, Position.position_code
    )
    if status_filter:
        stmt = stmt.where(Position.position_status == status_filter)
    rows = (await db.execute(stmt)).scalars().all()
    return list(rows)


async def get_position(db: AsyncSession, code: str) -> Position:
    row = (
        await db.execute(select(Position).where(Position.position_code == code.upper()))
    ).scalar_one_or_none()
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Position not found"
        )
    return row


async def create_position(
    db: AsyncSession, *, payload, actor_id: int, ip: str | None, ua: str | None
) -> Position:
    existing = (
        await db.execute(
            select(Position).where(Position.position_code == payload.position_code)
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Position {payload.position_code} already exists",
        )

    row = Position(
        position_code=payload.position_code,
        position_name=payload.position_name,
        position_acronym=payload.position_acronym or "",
        position_status="Active",
        hierarchy_level=payload.hierarchy_level,
        display_order=payload.display_order,
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(row)
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="position_created",
        entity_type="position",
        entity_id=row.position_code,
        after_state={"name": row.position_name, "level": row.hierarchy_level},
        ip_address=ip,
        user_agent=ua,
    )
    return row


async def update_position(
    db: AsyncSession,
    *,
    code: str,
    payload,
    actor_id: int,
    ip: str | None,
    ua: str | None,
) -> Position:
    row = await get_position(db, code)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return row

    tier = updates.pop("leadership_tier", None)
    order = updates.pop("leadership_order", None)
    before = {k: getattr(row, k) for k in updates.keys()}
    before.update(leadership_tier=row.leadership_tier, leadership_order=row.leadership_order)
    for k, v in updates.items():
        setattr(row, k, v)
    meta = dict(row.extra_metadata or {})
    if tier == "none":
        meta.pop("leadership_tier", None)
        meta.pop("leadership_order", None)
    elif tier:
        meta["leadership_tier"] = tier
    if order is not None and tier != "none":
        meta["leadership_order"] = order
    row.extra_metadata = meta
    updates.update(leadership_tier=row.leadership_tier, leadership_order=row.leadership_order)
    row.updated_at = _now()
    await db.commit()

    after = {k: getattr(row, k) for k in updates.keys()}
    await write_audit(
        user_id=actor_id,
        action_type="position_updated",
        entity_type="position",
        entity_id=row.position_code,
        before_state={k: str(v) for k, v in before.items()},
        after_state={k: str(v) for k, v in after.items()},
        ip_address=ip,
        user_agent=ua,
    )
    return row


async def toggle_position_status(
    db: AsyncSession, *, code: str, actor_id: int, ip: str | None, ua: str | None
) -> Position:
    row = await get_position(db, code)
    before_status = row.position_status
    row.position_status = "Inactive" if row.position_status == "Active" else "Active"
    row.updated_at = _now()
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="position_toggled",
        entity_type="position",
        entity_id=row.position_code,
        before_state={"position_status": before_status},
        after_state={"position_status": row.position_status},
        ip_address=ip,
        user_agent=ua,
    )
    return row
