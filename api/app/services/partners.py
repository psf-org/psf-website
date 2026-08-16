from datetime import datetime, timezone
from sqlalchemy import select, func, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.models import Partner
from app.services.audit import write_audit


def _now() -> datetime:
    return datetime.now(timezone.utc)


CATEGORY_ORDER = {
    "platinum": 1,
    "gold": 2,
    "silver": 3,
    "bronze": 4,
    "media": 5,
    "institutional": 6,
    "standard": 7,
}


async def list_partners(
    db: AsyncSession,
    *,
    category: str | None = None,
    active_only: bool = False,
) -> tuple[list[Partner], int]:
    filters = []
    if category:
        filters.append(Partner.category == category)
    if active_only:
        filters.append(Partner.is_active.is_(True))

    stmt = select(Partner)
    if filters:
        stmt = stmt.where(and_(*filters))
    rows = (
        (
            await db.execute(
                stmt.order_by(
                    Partner.category.asc(),
                    Partner.display_order.asc(),
                    Partner.name.asc(),
                )
            )
        )
        .scalars()
        .all()
    )

    total = (await db.execute(select(func.count(Partner.partner_id)))).scalar_one()
    return list(rows), total


async def get_partner(db: AsyncSession, partner_id: int) -> Partner:
    p = (
        await db.execute(select(Partner).where(Partner.partner_id == partner_id))
    ).scalar_one_or_none()
    if p is None:
        raise HTTPException(status_code=404, detail="Partner not found")
    return p


async def create_partner(
    db: AsyncSession,
    *,
    name: str,
    slug: str,
    logo_path: str | None,
    category: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Partner:
    existing = (
        await db.execute(select(Partner).where(Partner.slug == slug))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=409, detail=f"Slug '{slug}' already exists")

    max_order = (
        await db.execute(
            select(func.coalesce(func.max(Partner.display_order), -1)).where(
                Partner.category == category
            )
        )
    ).scalar_one()

    now_ts = _now()
    p = Partner(
        name=name,
        slug=slug,
        logo_path=logo_path,
        category=category,
        display_order=max_order + 1,
        is_active=True,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(p)
    await db.commit()
    await db.refresh(p)
    await write_audit(
        user_id=actor_id,
        action_type="partner_created",
        entity_type="partner",
        entity_id=str(p.partner_id),
        after_state={"name": name, "slug": slug, "category": category},
        ip_address=ip,
        user_agent=user_agent,
    )
    return p


async def update_partner(
    db: AsyncSession,
    *,
    partner_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Partner:
    p = await get_partner(db, partner_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return p
    before = {k: getattr(p, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(p, k, v)
    p.updated_at = _now()
    await db.commit()
    await db.refresh(p)
    await write_audit(
        user_id=actor_id,
        action_type="partner_updated",
        entity_type="partner",
        entity_id=str(p.partner_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in updates.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return p


async def replace_logo(
    db: AsyncSession,
    *,
    partner_id: int,
    logo_path: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Partner:
    p = await get_partner(db, partner_id)
    before = p.logo_path
    p.logo_path = logo_path
    p.updated_at = _now()
    await db.commit()
    await db.refresh(p)
    await write_audit(
        user_id=actor_id,
        action_type="partner_logo_updated",
        entity_type="partner",
        entity_id=str(p.partner_id),
        before_state={"logo_path": before},
        after_state={"logo_path": logo_path},
        ip_address=ip,
        user_agent=user_agent,
    )
    return p


async def delete_partner(
    db: AsyncSession,
    *,
    partner_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    p = await get_partner(db, partner_id)
    snapshot = {"partner_id": p.partner_id, "name": p.name, "slug": p.slug}
    await db.delete(p)
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="partner_deleted",
        entity_type="partner",
        entity_id=str(partner_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )
