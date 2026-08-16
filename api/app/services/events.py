from datetime import datetime, timezone
from fastapi import HTTPException
from pydantic import Field
from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Event
from app.services.audit import write_audit


_STATUS_TRANSITIONS = {
    "draft": {"published"},
    "published": {"archived"},
    "archived": set(),
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ==========================================================
# Admin — used by /content/events router
# ==========================================================


async def list_events(
    db: AsyncSession,
    *,
    status_filter: str | None = None,
    timeframe: str | None = None,  # "upcoming" | "past" | None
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

    order = Event.starts_at.desc() if timeframe == "past" else Event.starts_at.asc()
    rows = (
        (await db.execute(stmt.order_by(order).offset((page - 1) * size).limit(size)))
        .scalars()
        .all()
    )
    return list(rows), int(total or 0)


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

    e = Event(
        **payload.model_dump(),
        status="draft",
        author_user_id=author_user_id,
        author_name_cached=author_name_cached,
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(e)
    await db.commit()
    await db.refresh(e)

    await write_audit(
        user_id=author_user_id,
        action_type="event_created",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state={},
        after_state={"slug": e.slug, "title_en": e.title_en},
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
    before = {
        "title_en": e.title_en,
        "status": e.status,
        "starts_at": e.starts_at.isoformat() if e.starts_at else None,
    }

    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(e, k, v)
    e.updated_at = _now()

    await db.commit()
    await db.refresh(e)

    await write_audit(
        user_id=actor_id,
        action_type="event_updated",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state=before,
        after_state={"title_en": e.title_en, "status": e.status},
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
    before = {"cover_image_path": e.cover_image_path}
    e.cover_image_path = cover_path
    e.updated_at = _now()
    await db.commit()
    await db.refresh(e)

    await write_audit(
        user_id=actor_id,
        action_type="event_cover_updated",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state=before,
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
    allowed = _STATUS_TRANSITIONS.get(e.status, set())
    if target not in allowed:
        raise HTTPException(
            status_code=400, detail=f"Cannot transition from '{e.status}' to '{target}'"
        )
    if target == "published" and not actor_has_publish:
        raise HTTPException(
            status_code=403, detail="You lack the 'post_publish' privilege"
        )
    if target == "archived" and not actor_has_delete:
        raise HTTPException(
            status_code=403, detail="You lack the 'post_delete' privilege"
        )

    before = {"status": e.status}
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
        before_state=before,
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
    if e.status != "archived":
        raise HTTPException(
            status_code=400,
            detail="Only archived events can be deleted. Use Archive first.",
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
        after_state={},
        ip_address=ip,
        user_agent=user_agent,
    )


# ==========================================================
# Public — used by /public/events router (new)
# ==========================================================


async def list_public_events(
    db: AsyncSession,
    *,
    status: str = "all",  # all | upcoming | past | featured
    # event_type: str | None = None,
    event_type: str = Field(
        default="other",
        pattern="^(exhibition|ritf_expo|gbf|conference|workshop|webinar|trade_mission|ceremony|other)$",
    ),
    series: str | None = None,
    featured_only: bool = False,
    limit: int = 50,
) -> list[Event]:
    q = select(Event).where(
        Event.is_publicly_visible == True,  # noqa: E712
        Event.status == "published",
    )

    if event_type:
        q = q.where(func.lower(Event.event_type) == event_type.lower())

    if series:
        q = q.where(func.lower(Event.series) == series.lower())

    if featured_only:
        q = q.where(Event.is_featured == True)  # noqa: E712

    now = _now()
    if status == "upcoming":
        q = q.where(or_(Event.ends_at.is_(None), Event.ends_at >= now))
        q = q.order_by(Event.starts_at.asc())
    elif status == "past":
        q = q.where(Event.ends_at < now)
        q = q.order_by(Event.starts_at.desc())
    elif status == "featured":
        q = q.where(Event.is_featured == True)  # noqa: E712
        q = q.order_by(Event.starts_at.desc())
    else:
        q = q.order_by(Event.starts_at.desc())

    q = q.limit(limit)
    return (await db.execute(q)).scalars().all()


async def get_public_event_by_slug(db: AsyncSession, slug: str) -> Event:
    e = (
        await db.execute(
            select(Event).where(
                Event.slug == slug,
                Event.is_publicly_visible == True,  # noqa: E712
                Event.status == "published",
            )
        )
    ).scalar_one_or_none()
    if e is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return e
