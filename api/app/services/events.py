from datetime import datetime, timezone
from sqlalchemy import select, func, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.models import Event
from app.services.audit import write_audit


ALLOWED_TRANSITIONS = {
    "draft": {"review", "published", "archived"},
    "review": {"draft", "published", "archived"},
    "published": {"draft", "archived"},
    "archived": set(),
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def list_events(
    db: AsyncSession,
    *,
    status_filter: str | None = None,
    timeframe: str | None = None,  # "upcoming" | "past" | None (all)
    q: str | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[Event], int]:
    filters = []
    if status_filter:
        filters.append(Event.status == status_filter)
    if timeframe == "upcoming":
        filters.append(Event.starts_at >= _now())
    elif timeframe == "past":
        filters.append(Event.starts_at < _now())
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(Event.title_en).like(like),
                func.lower(Event.slug).like(like),
                func.lower(func.coalesce(Event.location_name, "")).like(like),
            )
        )

    stmt = select(Event)
    if filters:
        stmt = stmt.where(and_(*filters))

    count_stmt = select(func.count(Event.event_id))
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    # Upcoming sorted ascending (soonest first), past sorted descending
    if timeframe == "past":
        order = Event.starts_at.desc()
    else:
        order = Event.starts_at.asc()

    rows = (
        (await db.execute(stmt.order_by(order).offset((page - 1) * size).limit(size)))
        .scalars()
        .all()
    )
    return list(rows), total


async def get_event(db: AsyncSession, event_id: int) -> Event:
    e = (
        await db.execute(select(Event).where(Event.event_id == event_id))
    ).scalar_one_or_none()
    if e is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return e


async def create_event(
    db: AsyncSession,
    *,
    payload,
    author_user_id: int,
    author_name_cached: str | None,
    ip: str | None,
    user_agent: str | None,
) -> Event:
    existing = (
        await db.execute(select(Event).where(Event.slug == payload.slug))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409, detail=f"Slug '{payload.slug}' already exists"
        )

    now_ts = _now()
    e = Event(
        **payload.model_dump(),
        status="draft",
        author_user_id=author_user_id,
        author_name_cached=author_name_cached,
        view_count=0,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(e)
    await db.commit()
    await db.refresh(e)

    await write_audit(
        user_id=author_user_id,
        action_type="event_created",
        entity_type="event",
        entity_id=str(e.event_id),
        after_state={
            "slug": e.slug,
            "title_en": e.title_en,
            "starts_at": str(e.starts_at),
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return e


async def update_event(
    db: AsyncSession,
    *,
    event_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Event:
    e = await get_event(db, event_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return e

    if "slug" in updates and updates["slug"] != e.slug:
        clash = (
            await db.execute(
                select(Event).where(
                    Event.slug == updates["slug"], Event.event_id != e.event_id
                )
            )
        ).scalar_one_or_none()
        if clash:
            raise HTTPException(
                status_code=409, detail=f"Slug '{updates['slug']}' already in use"
            )

    before = {k: getattr(e, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(e, k, v)
    e.updated_at = _now()
    await db.commit()
    await db.refresh(e)

    after = {k: getattr(e, k) for k in updates.keys()}
    await write_audit(
        user_id=actor_id,
        action_type="event_updated",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in after.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return e


async def set_cover_image(
    db: AsyncSession,
    *,
    event_id: int,
    cover_path: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Event:
    e = await get_event(db, event_id)
    before = e.cover_image_path
    e.cover_image_path = cover_path
    e.updated_at = _now()
    await db.commit()
    await db.refresh(e)
    await write_audit(
        user_id=actor_id,
        action_type="event_cover_updated",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state={"cover_image_path": before},
        after_state={"cover_image_path": cover_path},
        ip_address=ip,
        user_agent=user_agent,
    )
    return e


async def change_status(
    db: AsyncSession,
    *,
    event_id: int,
    target: str,
    actor_id: int,
    actor_has_publish: bool,
    actor_has_delete: bool,
    ip: str | None,
    user_agent: str | None,
) -> Event:
    e = await get_event(db, event_id)
    if target == e.status:
        return e
    if target not in ALLOWED_TRANSITIONS.get(e.status, set()):
        raise HTTPException(
            status_code=400, detail=f"Cannot transition from {e.status} to {target}"
        )
    if target == "published" and not actor_has_publish:
        raise HTTPException(status_code=403, detail="Missing post_publish privilege")
    if target == "archived" and not actor_has_delete:
        raise HTTPException(status_code=403, detail="Missing post_delete privilege")

    before_status = e.status
    e.status = target
    e.updated_at = _now()
    if target == "published" and e.published_at is None:
        e.published_at = _now()
    await db.commit()
    await db.refresh(e)
    await write_audit(
        user_id=actor_id,
        action_type=f"event_status_{target}",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state={"status": before_status},
        after_state={"status": target},
        ip_address=ip,
        user_agent=user_agent,
    )
    return e


async def delete_event(
    db: AsyncSession,
    *,
    event_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    e = await get_event(db, event_id)
    if e.status != "draft":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete event in status '{e.status}'. Use Archive instead.",
        )
    snapshot = {"event_id": e.event_id, "slug": e.slug, "title_en": e.title_en}
    await db.delete(e)
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="event_deleted",
        entity_type="event",
        entity_id=str(event_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )
