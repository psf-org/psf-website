from datetime import datetime, timezone
from sqlalchemy import select, func, or_, and_, update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status
from app.models.article import Article  # Just to adjust to the model path

from app.models import Article, ArticleCategory
from app.services.audit import write_audit


# Valid status transitions
ALLOWED_TRANSITIONS = {
    "draft": {"review", "published", "archived"},
    "review": {"draft", "published", "archived"},
    "published": {"draft", "archived"},
    "archived": {"draft"},  # can be restored to draft (needs post_publish)
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def list_categories(db: AsyncSession) -> list[ArticleCategory]:
    rows = (
        (
            await db.execute(
                select(ArticleCategory)
                .where(ArticleCategory.is_active.is_(True))
                .order_by(ArticleCategory.display_order, ArticleCategory.name_en)
            )
        )
        .scalars()
        .all()
    )
    return list(rows)


async def list_articles(
    db: AsyncSession,
    *,
    status_filter: str | None = None,
    category_id: int | None = None,
    q: str | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[dict], int]:
    filters = []
    if status_filter:
        filters.append(Article.status == status_filter)
    if category_id is not None:
        filters.append(Article.category_id == category_id)
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(Article.title_en).like(like),
                func.lower(Article.slug).like(like),
                func.lower(func.coalesce(Article.title_rw, "")).like(like),
                func.lower(func.coalesce(Article.title_fr, "")).like(like),
            )
        )

    base = select(Article, ArticleCategory.name_en.label("category_name_en")).outerjoin(
        ArticleCategory, ArticleCategory.category_id == Article.category_id
    )
    if filters:
        base = base.where(and_(*filters))

    count_stmt = select(func.count(Article.article_id))
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    rows = (
        await db.execute(
            base.order_by(Article.updated_at.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
    ).all()

    enriched = []
    for art, cat_name in rows:
        d = {col.name: getattr(art, col.name) for col in art.__table__.columns}
        d["category_name_en"] = cat_name
        enriched.append(d)

    return enriched, total


async def get_article(db: AsyncSession, article_id: int) -> Article:
    art = (
        await db.execute(select(Article).where(Article.article_id == article_id))
    ).scalar_one_or_none()
    if art is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Article not found"
        )
    return art


async def create_article(
    db: AsyncSession,
    *,
    payload,
    author_user_id: int,
    author_name_cached: str | None,
    ip: str | None,
    user_agent: str | None,
) -> Article:
    existing = (
        await db.execute(select(Article).where(Article.slug == payload.slug))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Article slug '{payload.slug}' already exists",
        )

    now_ts = _now()
    data = payload.model_dump()
    art = Article(
        **data,
        status="draft",
        author_user_id=author_user_id,
        author_name_cached=author_name_cached,
        view_count=0,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(art)
    await db.commit()
    await db.refresh(art)

    # Audit via psf_accounts session — different DB but we still log
    await write_audit(
        user_id=author_user_id,
        action_type="article_created",
        entity_type="article",
        entity_id=str(art.article_id),
        after_state={"slug": art.slug, "title_en": art.title_en, "status": art.status},
        ip_address=ip,
        user_agent=user_agent,
    )
    return art


async def update_article(
    db: AsyncSession,
    *,
    article_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Article:
    art = await get_article(db, article_id)

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return art

    # slug uniqueness on change
    if "slug" in updates and updates["slug"] != art.slug:
        clash = (
            await db.execute(
                select(Article).where(
                    Article.slug == updates["slug"],
                    Article.article_id != art.article_id,
                )
            )
        ).scalar_one_or_none()
        if clash:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Slug '{updates['slug']}' is already used by another article",
            )

    before = {k: getattr(art, k) for k in updates.keys()}

    for k, v in updates.items():
        setattr(art, k, v)
    art.updated_at = _now()

    await db.commit()
    await db.refresh(art)

    after = {k: getattr(art, k) for k in updates.keys()}
    await write_audit(
        user_id=actor_id,
        action_type="article_updated",
        entity_type="article",
        entity_id=str(art.article_id),
        before_state={
            k: str(v)[:200] if v is not None else None for k, v in before.items()
        },
        after_state={
            k: str(v)[:200] if v is not None else None for k, v in after.items()
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return art


async def change_status(
    db: AsyncSession,
    *,
    article_id: int,
    target: str,
    actor_id: int,
    actor_has_publish: bool,
    actor_has_delete: bool,
    ip: str | None,
    user_agent: str | None,
) -> Article:
    art = await get_article(db, article_id)

    if target == art.status:
        return art

    if target not in ALLOWED_TRANSITIONS.get(art.status, set()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot transition from {art.status} to {target}",
        )

    if target == "published" and not actor_has_publish:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Missing post_publish privilege",
        )
    if target == "archived" and not actor_has_delete:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Missing post_delete privilege",
        )

    # NEW: restoring from archive requires publish rights
    if art.status == "archived" and target == "draft" and not actor_has_publish:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Missing post_publish privilege to restore an archived article",
        )

    before_status = art.status
    art.status = target
    art.updated_at = _now()
    if target == "published" and art.published_at is None:
        art.published_at = _now()

    await db.commit()
    await db.refresh(art)

    await write_audit(
        user_id=actor_id,
        action_type=f"article_status_{target}",
        entity_type="article",
        entity_id=str(art.article_id),
        before_state={"status": before_status},
        after_state={"status": target},
        ip_address=ip,
        user_agent=user_agent,
    )
    return art


async def delete_article(
    db: AsyncSession,
    *,
    article_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    """Hard-delete an article. Only allowed if status='draft'."""
    art = await get_article(db, article_id)
    if art.status != "draft":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot delete article in status '{art.status}'. "
            f"Use Archive instead to retire published or reviewed articles.",
        )

    snapshot = {
        "article_id": art.article_id,
        "slug": art.slug,
        "title_en": art.title_en,
        "status": art.status,
    }
    await db.delete(art)
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="article_deleted",
        entity_type="article",
        entity_id=str(article_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )


async def set_cover_image(
    db: AsyncSession,
    *,
    article_id: int,
    cover_path: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Article:
    art = await get_article(db, article_id)
    before = art.featured_image_path
    art.featured_image_path = cover_path
    art.updated_at = _now()
    await db.commit()
    await db.refresh(art)

    await write_audit(
        user_id=actor_id,
        action_type="article_cover_updated",
        entity_type="article",
        entity_id=str(article_id),
        before_state={"featured_image_path": before},
        after_state={"featured_image_path": cover_path},
        ip_address=ip,
        user_agent=user_agent,
    )
    return art


async def _related_for(db, art, limit=5):
    stmt = (
        select(Article)
        .where(
            Article.article_id != art.article_id,
            Article.status == "published",
            Article.is_public_visible == True,  # noqa: E712
        )
        .order_by(Article.published_at.desc())
        .limit(limit + 3)
    )
    rows = (await db.execute(stmt)).scalars().all()
    # prefer same category, then fill with recent
    same = [r for r in rows if art.category_id and r.category_id == art.category_id]
    others = [r for r in rows if r not in same]
    picked = (same + others)[:limit]
    return [
        {
            "slug": r.slug,
            "title_en": r.title_en,
            "featured_image_path": r.featured_image_path,
            "published_at": r.published_at.isoformat() if r.published_at else None,
        }
        for r in picked
    ]
