from datetime import datetime, timezone
from sqlalchemy import select, func, update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.models import Banner
from app.services.audit import write_audit


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def list_banners(
    db: AsyncSession, *, active_only: bool = False
) -> tuple[list[Banner], int]:
    stmt = select(Banner)
    if active_only:
        stmt = stmt.where(Banner.is_active.is_(True))
    rows = (
        (
            await db.execute(
                stmt.order_by(Banner.display_order.asc(), Banner.banner_id.asc())
            )
        )
        .scalars()
        .all()
    )
    total = (await db.execute(select(func.count(Banner.banner_id)))).scalar_one()
    return list(rows), total


async def get_banner(db: AsyncSession, banner_id: int) -> Banner:
    b = (
        await db.execute(select(Banner).where(Banner.banner_id == banner_id))
    ).scalar_one_or_none()
    if b is None:
        raise HTTPException(status_code=404, detail="Banner not found")
    return b


async def create_banner(
    db: AsyncSession,
    *,
    image_path: str,
    title_en: str | None,
    subtitle_en: str | None,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Banner:
    now_ts = _now()
    # New banner goes to the end of the order
    max_order = (
        await db.execute(select(func.coalesce(func.max(Banner.display_order), -1)))
    ).scalar_one()

    b = Banner(
        image_path=image_path,
        title_en=title_en,
        subtitle_en=subtitle_en,
        display_order=max_order + 1,
        is_active=True,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(b)
    await db.commit()
    await db.refresh(b)

    await write_audit(
        user_id=actor_id,
        action_type="banner_created",
        entity_type="banner",
        entity_id=str(b.banner_id),
        after_state={
            "image_path": image_path,
            "title_en": title_en,
            "display_order": b.display_order,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return b


async def update_banner(
    db: AsyncSession,
    *,
    banner_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Banner:
    b = await get_banner(db, banner_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return b

    before = {k: getattr(b, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(b, k, v)
    b.updated_at = _now()
    await db.commit()
    await db.refresh(b)

    after = {k: getattr(b, k) for k in updates.keys()}
    await write_audit(
        user_id=actor_id,
        action_type="banner_updated",
        entity_type="banner",
        entity_id=str(b.banner_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in after.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return b


async def replace_image(
    db: AsyncSession,
    *,
    banner_id: int,
    image_path: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Banner:
    b = await get_banner(db, banner_id)
    before = b.image_path
    b.image_path = image_path
    b.updated_at = _now()
    await db.commit()
    await db.refresh(b)
    await write_audit(
        user_id=actor_id,
        action_type="banner_image_replaced",
        entity_type="banner",
        entity_id=str(b.banner_id),
        before_state={"image_path": before},
        after_state={"image_path": image_path},
        ip_address=ip,
        user_agent=user_agent,
    )
    return b


async def toggle_active(
    db: AsyncSession,
    *,
    banner_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Banner:
    b = await get_banner(db, banner_id)
    before = b.is_active
    b.is_active = not b.is_active
    b.updated_at = _now()
    await db.commit()
    await db.refresh(b)
    await write_audit(
        user_id=actor_id,
        action_type="banner_toggled",
        entity_type="banner",
        entity_id=str(b.banner_id),
        before_state={"is_active": before},
        after_state={"is_active": b.is_active},
        ip_address=ip,
        user_agent=user_agent,
    )
    return b


async def reorder_banner(
    db: AsyncSession,
    *,
    banner_id: int,
    direction: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> list[Banner]:
    if direction not in {"up", "down"}:
        raise HTTPException(status_code=400, detail="direction must be 'up' or 'down'")

    b = await get_banner(db, banner_id)
    my_order = b.display_order

    if direction == "up":
        # Find the row with the next-lower display_order
        neighbour = (
            await db.execute(
                select(Banner)
                .where(Banner.display_order < my_order)
                .order_by(Banner.display_order.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
    else:
        neighbour = (
            await db.execute(
                select(Banner)
                .where(Banner.display_order > my_order)
                .order_by(Banner.display_order.asc())
                .limit(1)
            )
        ).scalar_one_or_none()

    if neighbour is None:
        # Already at the edge — no-op
        rows, _ = await list_banners(db)
        return rows

    # Swap
    b.display_order, neighbour.display_order = neighbour.display_order, my_order
    now_ts = _now()
    b.updated_at = now_ts
    neighbour.updated_at = now_ts
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type=f"banner_reorder_{direction}",
        entity_type="banner",
        entity_id=str(banner_id),
        before_state={"display_order": my_order},
        after_state={
            "display_order": b.display_order,
            "swapped_with_id": neighbour.banner_id,
        },
        ip_address=ip,
        user_agent=user_agent,
    )

    rows, _ = await list_banners(db)
    return rows


async def delete_banner(
    db: AsyncSession,
    *,
    banner_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    b = await get_banner(db, banner_id)
    snapshot = {
        "banner_id": b.banner_id,
        "title_en": b.title_en,
        "image_path": b.image_path,
    }
    await db.delete(b)
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="banner_deleted",
        entity_type="banner",
        entity_id=str(banner_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )
