from datetime import datetime, timezone
from sqlalchemy import select, func, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.models import Gallery, GalleryItem
from app.services.audit import write_audit


ALLOWED_TRANSITIONS = {
    "draft": {"published", "archived"},
    "published": {"draft", "archived"},
    "archived": set(),
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def list_galleries(
    db: AsyncSession,
    *,
    status_filter: str | None = None,
    q: str | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[dict], int]:
    filters = []
    if status_filter:
        filters.append(Gallery.status == status_filter)
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(Gallery.title_en).like(like),
                func.lower(Gallery.slug).like(like),
            )
        )

    item_count_sq = (
        select(
            GalleryItem.gallery_id, func.count(GalleryItem.item_id).label("cnt")
        ).group_by(GalleryItem.gallery_id)
    ).subquery()

    stmt = select(
        Gallery, func.coalesce(item_count_sq.c.cnt, 0).label("item_count")
    ).outerjoin(item_count_sq, item_count_sq.c.gallery_id == Gallery.gallery_id)
    if filters:
        stmt = stmt.where(and_(*filters))

    count_stmt = select(func.count(Gallery.gallery_id))
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    rows = (
        await db.execute(
            stmt.order_by(Gallery.updated_at.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
    ).all()

    enriched = []
    for g, item_count in rows:
        d = {col.name: getattr(g, col.name) for col in g.__table__.columns}
        d["item_count"] = item_count or 0
        enriched.append(d)
    return enriched, total


async def get_gallery_with_items(
    db: AsyncSession, gallery_id: int
) -> tuple[Gallery, list[GalleryItem]]:
    g = (
        await db.execute(select(Gallery).where(Gallery.gallery_id == gallery_id))
    ).scalar_one_or_none()
    if g is None:
        raise HTTPException(status_code=404, detail="Gallery not found")
    items = (
        (
            await db.execute(
                select(GalleryItem)
                .where(GalleryItem.gallery_id == gallery_id)
                .order_by(GalleryItem.display_order.asc(), GalleryItem.item_id.asc())
            )
        )
        .scalars()
        .all()
    )
    return g, list(items)


async def list_public_galleries(
    db: AsyncSession,
    *,
    featured_only: bool = False,
    limit: int = 60,
) -> list[tuple[Gallery, int]]:
    """Published, publicly-visible galleries with their item counts."""
    from sqlalchemy import select, func
    from app.models import GalleryItem

    q = (
        select(
            Gallery,
            func.count(GalleryItem.item_id).label("item_count"),
        )
        .outerjoin(GalleryItem, GalleryItem.gallery_id == Gallery.gallery_id)
        .where(
            Gallery.is_public_visible == True,  # noqa: E712
            Gallery.status == "published",
        )
        .group_by(Gallery.gallery_id)
    )
    if featured_only:
        q = q.where(Gallery.is_featured == True)  # noqa: E712
    q = q.order_by(
        Gallery.is_featured.desc(), Gallery.published_at.desc().nullslast()
    ).limit(limit)

    rows = (await db.execute(q)).all()
    return [(r[0], int(r[1] or 0)) for r in rows]


async def get_public_gallery_by_slug(db: AsyncSession, slug: str):
    """A single published gallery + its items ordered by display_order."""
    from sqlalchemy import select
    from app.models import GalleryItem

    g = (
        await db.execute(
            select(Gallery).where(
                Gallery.slug == slug,
                Gallery.is_public_visible == True,  # noqa: E712
                Gallery.status == "published",
            )
        )
    ).scalar_one_or_none()
    if g is None:
        return None, []

    items = (
        (
            await db.execute(
                select(GalleryItem)
                .where(GalleryItem.gallery_id == g.gallery_id)
                .order_by(GalleryItem.display_order.asc(), GalleryItem.item_id.asc())
            )
        )
        .scalars()
        .all()
    )
    return g, items


async def get_gallery(db: AsyncSession, gallery_id: int) -> Gallery:
    g = (
        await db.execute(select(Gallery).where(Gallery.gallery_id == gallery_id))
    ).scalar_one_or_none()
    if g is None:
        raise HTTPException(status_code=404, detail="Gallery not found")
    return g


async def create_gallery(
    db: AsyncSession,
    *,
    payload,
    author_user_id: int,
    author_name_cached: str | None,
    ip: str | None,
    user_agent: str | None,
) -> Gallery:
    existing = (
        await db.execute(select(Gallery).where(Gallery.slug == payload.slug))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409, detail=f"Slug '{payload.slug}' already exists"
        )

    data = payload.model_dump()

    # Guard: only keep event_id if it points to a real event; else null it.
    # Prevents FK violations from a stale/placeholder id coming from the form.
    event_id = data.get("event_id")
    if event_id is not None:
        from app.models import Event

        exists = (
            await db.execute(select(Event.event_id).where(Event.event_id == event_id))
        ).scalar_one_or_none()
        if exists is None:
            data["event_id"] = None  # detach rather than fail

    now_ts = _now()
    g = Gallery(
        **data,
        status="draft",
        author_user_id=author_user_id,
        author_name_cached=author_name_cached,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(g)
    await db.commit()
    await db.refresh(g)

    await write_audit(
        user_id=author_user_id,
        action_type="gallery_created",
        entity_type="gallery",
        entity_id=str(g.gallery_id),
        after_state={"slug": g.slug, "title_en": g.title_en},
        ip_address=ip,
        user_agent=user_agent,
    )
    return g


async def update_gallery(
    db: AsyncSession,
    *,
    gallery_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Gallery:
    g = await get_gallery(db, gallery_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return g
    if "slug" in updates and updates["slug"] != g.slug:
        clash = (
            await db.execute(
                select(Gallery).where(
                    Gallery.slug == updates["slug"], Gallery.gallery_id != g.gallery_id
                )
            )
        ).scalar_one_or_none()
        if clash:
            raise HTTPException(
                status_code=409, detail=f"Slug '{updates['slug']}' already in use"
            )

    before = {k: getattr(g, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(g, k, v)
    g.updated_at = _now()
    await db.commit()
    await db.refresh(g)

    await write_audit(
        user_id=actor_id,
        action_type="gallery_updated",
        entity_type="gallery",
        entity_id=str(g.gallery_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in updates.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return g


async def add_items(
    db: AsyncSession,
    *,
    gallery_id: int,
    image_paths: list[str],
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> list[GalleryItem]:
    g = await get_gallery(db, gallery_id)

    max_order = (
        await db.execute(
            select(func.coalesce(func.max(GalleryItem.display_order), -1)).where(
                GalleryItem.gallery_id == gallery_id
            )
        )
    ).scalar_one()

    now_ts = _now()
    new_items = []
    for idx, path in enumerate(image_paths):
        item = GalleryItem(
            gallery_id=gallery_id,
            image_path=path,
            display_order=max_order + 1 + idx,
            extra_metadata={},
            created_at=now_ts,
        )
        db.add(item)
        new_items.append(item)

    g.updated_at = now_ts
    await db.commit()
    for item in new_items:
        await db.refresh(item)

    await write_audit(
        user_id=actor_id,
        action_type="gallery_items_added",
        entity_type="gallery",
        entity_id=str(gallery_id),
        after_state={
            "item_count": len(new_items),
            "first_path": image_paths[0] if image_paths else None,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return new_items


async def update_item(
    db: AsyncSession,
    *,
    item_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> GalleryItem:
    item = (
        await db.execute(select(GalleryItem).where(GalleryItem.item_id == item_id))
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(item, k, v)
    await db.commit()
    await db.refresh(item)
    return item


async def delete_item(
    db: AsyncSession,
    *,
    item_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    item = (
        await db.execute(select(GalleryItem).where(GalleryItem.item_id == item_id))
    ).scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Item not found")
    snapshot = {
        "item_id": item.item_id,
        "gallery_id": item.gallery_id,
        "image_path": item.image_path,
    }
    await db.delete(item)
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="gallery_item_deleted",
        entity_type="gallery_item",
        entity_id=str(item_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )


async def change_status(
    db: AsyncSession,
    *,
    gallery_id: int,
    target: str,
    actor_id: int,
    actor_has_publish: bool,
    actor_has_delete: bool,
    ip: str | None,
    user_agent: str | None,
) -> Gallery:
    g = await get_gallery(db, gallery_id)
    if target == g.status:
        return g
    if target not in ALLOWED_TRANSITIONS.get(g.status, set()):
        raise HTTPException(
            status_code=400, detail=f"Cannot transition from {g.status} to {target}"
        )
    if target == "published" and not actor_has_publish:
        raise HTTPException(status_code=403, detail="Missing post_publish privilege")
    if target == "archived" and not actor_has_delete:
        raise HTTPException(status_code=403, detail="Missing post_delete privilege")
    before_status = g.status
    g.status = target
    g.updated_at = _now()
    if target == "published" and g.published_at is None:
        g.published_at = _now()
    await db.commit()
    await db.refresh(g)
    await write_audit(
        user_id=actor_id,
        action_type=f"gallery_status_{target}",
        entity_type="gallery",
        entity_id=str(g.gallery_id),
        before_state={"status": before_status},
        after_state={"status": target},
        ip_address=ip,
        user_agent=user_agent,
    )
    return g


async def delete_gallery(
    db: AsyncSession,
    *,
    gallery_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    g = await get_gallery(db, gallery_id)
    if g.status != "draft":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete gallery in status '{g.status}'. Use Archive instead.",
        )
    snapshot = {"gallery_id": g.gallery_id, "slug": g.slug, "title_en": g.title_en}
    await db.delete(g)  # ON DELETE CASCADE removes gallery_items
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="gallery_deleted",
        entity_type="gallery",
        entity_id=str(gallery_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )
