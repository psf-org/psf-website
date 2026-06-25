from datetime import datetime, timezone
from sqlalchemy import select, func, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status

from app.models import Newsletter
from app.services.audit import write_audit


ALLOWED_TRANSITIONS = {
    "draft": {"published", "archived"},
    "published": {"draft", "archived"},
    "archived": set(),
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def list_newsletters(
    db: AsyncSession,
    *,
    status_filter: str | None = None,
    q: str | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[Newsletter], int]:
    filters = []
    if status_filter:
        filters.append(Newsletter.status == status_filter)
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(Newsletter.title_en).like(like),
                func.lower(Newsletter.slug).like(like),
            )
        )

    stmt = select(Newsletter)
    if filters:
        stmt = stmt.where(and_(*filters))

    count_stmt = select(func.count(Newsletter.newsletter_id))
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    rows = (
        (
            await db.execute(
                stmt.order_by(Newsletter.publication_month.desc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        .scalars()
        .all()
    )

    return list(rows), total


async def get_newsletter(db: AsyncSession, newsletter_id: int) -> Newsletter:
    n = (
        await db.execute(
            select(Newsletter).where(Newsletter.newsletter_id == newsletter_id)
        )
    ).scalar_one_or_none()
    if n is None:
        raise HTTPException(status_code=404, detail="Newsletter not found")
    return n


async def create_newsletter(
    db: AsyncSession,
    *,
    payload,
    pdf_path: str,
    pdf_size_bytes: int,
    author_user_id: int,
    author_name_cached: str | None,
    ip: str | None,
    user_agent: str | None,
) -> Newsletter:
    existing = (
        await db.execute(select(Newsletter).where(Newsletter.slug == payload.slug))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409, detail=f"Slug '{payload.slug}' already exists"
        )

    now_ts = _now()
    n = Newsletter(
        **payload.model_dump(),
        pdf_path=pdf_path,
        pdf_size_bytes=pdf_size_bytes,
        status="draft",
        author_user_id=author_user_id,
        author_name_cached=author_name_cached,
        download_count=0,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(n)
    await db.commit()
    await db.refresh(n)

    await write_audit(
        user_id=author_user_id,
        action_type="newsletter_created",
        entity_type="newsletter",
        entity_id=str(n.newsletter_id),
        after_state={
            "slug": n.slug,
            "title_en": n.title_en,
            "publication_month": str(n.publication_month),
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return n


async def update_newsletter(
    db: AsyncSession,
    *,
    newsletter_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Newsletter:
    n = await get_newsletter(db, newsletter_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return n

    if "slug" in updates and updates["slug"] != n.slug:
        clash = (
            await db.execute(
                select(Newsletter).where(
                    Newsletter.slug == updates["slug"],
                    Newsletter.newsletter_id != n.newsletter_id,
                )
            )
        ).scalar_one_or_none()
        if clash:
            raise HTTPException(
                status_code=409, detail=f"Slug '{updates['slug']}' already in use"
            )

    before = {k: getattr(n, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(n, k, v)
    n.updated_at = _now()
    await db.commit()
    await db.refresh(n)

    after = {k: getattr(n, k) for k in updates.keys()}
    await write_audit(
        user_id=actor_id,
        action_type="newsletter_updated",
        entity_type="newsletter",
        entity_id=str(n.newsletter_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in after.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return n


async def set_thumbnail(
    db: AsyncSession,
    *,
    newsletter_id: int,
    thumbnail_path: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Newsletter:
    n = await get_newsletter(db, newsletter_id)
    before = n.thumbnail_path
    n.thumbnail_path = thumbnail_path
    n.updated_at = _now()
    await db.commit()
    await db.refresh(n)
    await write_audit(
        user_id=actor_id,
        action_type="newsletter_thumbnail_updated",
        entity_type="newsletter",
        entity_id=str(n.newsletter_id),
        before_state={"thumbnail_path": before},
        after_state={"thumbnail_path": thumbnail_path},
        ip_address=ip,
        user_agent=user_agent,
    )
    return n


async def replace_pdf(
    db: AsyncSession,
    *,
    newsletter_id: int,
    pdf_path: str,
    pdf_size_bytes: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Newsletter:
    n = await get_newsletter(db, newsletter_id)
    before = n.pdf_path
    n.pdf_path = pdf_path
    n.pdf_size_bytes = pdf_size_bytes
    n.updated_at = _now()
    await db.commit()
    await db.refresh(n)
    await write_audit(
        user_id=actor_id,
        action_type="newsletter_pdf_replaced",
        entity_type="newsletter",
        entity_id=str(n.newsletter_id),
        before_state={"pdf_path": before},
        after_state={"pdf_path": pdf_path, "pdf_size_bytes": pdf_size_bytes},
        ip_address=ip,
        user_agent=user_agent,
    )
    return n


async def change_status(
    db: AsyncSession,
    *,
    newsletter_id: int,
    target: str,
    actor_id: int,
    actor_has_publish: bool,
    actor_has_delete: bool,
    ip: str | None,
    user_agent: str | None,
) -> Newsletter:
    n = await get_newsletter(db, newsletter_id)
    if target == n.status:
        return n
    if target not in ALLOWED_TRANSITIONS.get(n.status, set()):
        raise HTTPException(
            status_code=400, detail=f"Cannot transition from {n.status} to {target}"
        )
    if target == "published" and not actor_has_publish:
        raise HTTPException(status_code=403, detail="Missing post_publish privilege")
    if target == "archived" and not actor_has_delete:
        raise HTTPException(status_code=403, detail="Missing post_delete privilege")

    before_status = n.status
    n.status = target
    n.updated_at = _now()
    if target == "published" and n.published_at is None:
        n.published_at = _now()
    await db.commit()
    await db.refresh(n)

    await write_audit(
        user_id=actor_id,
        action_type=f"newsletter_status_{target}",
        entity_type="newsletter",
        entity_id=str(n.newsletter_id),
        before_state={"status": before_status},
        after_state={"status": target},
        ip_address=ip,
        user_agent=user_agent,
    )
    return n


async def delete_newsletter(
    db: AsyncSession,
    *,
    newsletter_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    n = await get_newsletter(db, newsletter_id)
    if n.status != "draft":
        raise HTTPException(
            status_code=400,
            detail=f"Cannot delete newsletter in status '{n.status}'. Use Archive instead.",
        )

    snapshot = {
        "newsletter_id": n.newsletter_id,
        "slug": n.slug,
        "title_en": n.title_en,
    }
    await db.delete(n)
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="newsletter_deleted",
        entity_type="newsletter",
        entity_id=str(newsletter_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )
