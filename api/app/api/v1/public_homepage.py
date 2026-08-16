"""Public read-only endpoints needed by the homepage.

Each function tries the real model; if not present, returns an empty list
so the frontend gracefully hides the section.
"""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db


router = APIRouter(prefix="/public", tags=["public-homepage"])


def _maybe_import(model_name: str):
    """Soft import — returns None if not yet built."""
    try:
        mod = __import__("app.models", fromlist=[model_name])
        return getattr(mod, model_name, None)
    except Exception:
        return None


def _serialize(row, fields):
    out = {}
    for f in fields:
        v = getattr(row, f, None)
        # Convert datetimes to iso strings
        try:
            v = v.isoformat() if hasattr(v, "isoformat") else v
        except Exception:
            pass
        out[f] = v
    return out


# --------------------------------------------------------
# Posts (news/articles / press releases/ Public list)
# --------------------------------------------------------


@router.get("/posts")
async def list_posts(
    category: str | None = Query(None),
    limit: int = Query(12, ge=1, le=15),
    page: int = Query(1, ge=1),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    Article = _maybe_import("Article")
    if Article is None:
        return {"items": [], "total": 0, "page": page, "pages": 0}

    from sqlalchemy import and_

    filters = [
        Article.status == "published",
        Article.is_public_visible == True,  # noqa: E712
    ]
    # category by slug → resolve to category_id via ArticleCategory if present
    if category:
        ArticleCategory = _maybe_import("ArticleCategory")
        if ArticleCategory is not None:
            cat = (
                await apex_db.execute(
                    select(ArticleCategory).where(ArticleCategory.slug == category)
                )
            ).scalar_one_or_none()
            if cat is not None:
                filters.append(Article.category_id == cat.category_id)

    total = (
        await apex_db.execute(
            select(func.count(Article.article_id)).where(and_(*filters))
        )
    ).scalar_one()

    rows = (
        (
            await apex_db.execute(
                select(Article)
                .where(and_(*filters))
                .order_by(
                    Article.published_at.desc().nullslast(), Article.article_id.desc()
                )
                .offset((page - 1) * limit)
                .limit(limit)
            )
        )
        .scalars()
        .all()
    )

    items = []
    for a in rows:
        items.append(
            {
                "article_id": a.article_id,
                "slug": a.slug,
                "title_en": a.title_en,
                "title_rw": getattr(a, "title_rw", None),
                "title_fr": getattr(a, "title_fr", None),
                "excerpt_en": getattr(a, "excerpt_en", None),
                "featured_image_path": getattr(a, "featured_image_path", None),
                "category_id": getattr(a, "category_id", None),
                "tags": getattr(a, "tags", []) or [],
                "author_name_cached": getattr(a, "author_name_cached", None),
                "published_at": a.published_at.isoformat() if a.published_at else None,
                "view_count": getattr(a, "view_count", 0),
            }
        )

    pages = (total + limit - 1) // limit if total else 0
    return {"items": items, "total": total, "page": page, "pages": pages}


# --------------------------------------------------------
# Post (article) — public detail (+ view increment)
# --------------------------------------------------------
@router.get("/posts/{slug}")
async def get_post(
    slug: str,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    from fastapi import HTTPException

    Article = _maybe_import("Article")
    if Article is None:
        raise HTTPException(status_code=404, detail="Article not found")

    a = (
        await apex_db.execute(
            select(Article).where(
                Article.slug == slug,
                Article.status == "published",
                Article.is_public_visible == True,  # noqa: E712
            )
        )
    ).scalar_one_or_none()

    if a is None:
        raise HTTPException(status_code=404, detail="Article not found")

    # Increment view_count (best-effort, non-blocking on failure)
    try:
        a.view_count = (getattr(a, "view_count", 0) or 0) + 1
        await apex_db.commit()
        await apex_db.refresh(a)
    except Exception:
        await apex_db.rollback()

    # Resolve category slug for the "related" query and label
    category_slug = None
    category_label = None
    ArticleCategory = _maybe_import("ArticleCategory")
    if ArticleCategory is not None and getattr(a, "category_id", None):
        cat = (
            await apex_db.execute(
                select(ArticleCategory).where(
                    ArticleCategory.category_id == a.category_id
                )
            )
        ).scalar_one_or_none()
        if cat is not None:
            category_slug = cat.slug
            category_label = cat.name_en

    # Related: up to 3 other published articles in the same category
    related = []
    if getattr(a, "category_id", None):
        rel_rows = (
            (
                await apex_db.execute(
                    select(Article)
                    .where(
                        Article.category_id == a.category_id,
                        Article.article_id != a.article_id,
                        Article.status == "published",
                        Article.is_public_visible == True,  # noqa: E712
                    )
                    .order_by(Article.published_at.desc().nullslast())
                    .limit(3)
                )
            )
            .scalars()
            .all()
        )
        related = [
            {
                "slug": r.slug,
                "title_en": r.title_en,
                "excerpt_en": getattr(r, "excerpt_en", None),
                "featured_image_path": getattr(r, "featured_image_path", None),
                "published_at": r.published_at.isoformat() if r.published_at else None,
            }
            for r in rel_rows
        ]

    return {
        "article_id": a.article_id,
        "slug": a.slug,
        "title_en": a.title_en,
        "title_rw": getattr(a, "title_rw", None),
        "title_fr": getattr(a, "title_fr", None),
        "excerpt_en": getattr(a, "excerpt_en", None),
        "body_en": a.body_en,
        "body_rw": getattr(a, "body_rw", None),
        "body_fr": getattr(a, "body_fr", None),
        "featured_image_path": getattr(a, "featured_image_path", None),
        "featured_image_alt_en": getattr(a, "featured_image_alt_en", None),
        "category_id": getattr(a, "category_id", None),
        "category_slug": category_slug,
        "category_label": category_label,
        "tags": getattr(a, "tags", []) or [],
        "author_name_cached": getattr(a, "author_name_cached", None),
        "published_at": a.published_at.isoformat() if a.published_at else None,
        "view_count": getattr(a, "view_count", 0),
        "related": related,
    }


# --------------------------------------------------------
# Events
# --------------------------------------------------------
@router.get("/events")
async def list_events(
    status: str = Query("upcoming"),
    limit: int = Query(10, ge=1, le=100),
    event_type: str | None = None,
    series: str | None = None,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    Event = _maybe_import("Event")
    if Event is None:
        return {"items": [], "total": 0}
    from datetime import datetime, timezone

    q = select(Event)
    if hasattr(Event, "status"):
        q = q.where(Event.status == "active")
    now = datetime.now(timezone.utc)
    if status == "upcoming" and hasattr(Event, "start_at"):
        q = q.where(Event.start_at >= now).order_by(Event.start_at.asc())
    elif status == "past" and hasattr(Event, "start_at"):
        q = q.where(Event.start_at < now).order_by(Event.start_at.desc())
    if event_type and hasattr(Event, "event_type"):
        q = q.where(Event.event_type == event_type)
    if series:
        meta = getattr(Event, "extra_metadata", None) or getattr(
            Event, "metadata", None
        )
        if meta is not None:
            try:
                q = q.where(meta["series"].astext == series)
            except Exception:
                pass
    q = q.limit(limit)
    try:
        rows = (await apex_db.execute(q)).scalars().all()
    except Exception:
        rows = []
    fields = [
        "event_id",
        "slug",
        "title_en",
        "title",
        "subtitle",
        "start_at",
        "end_at",
        "venue",
        "cover_image_path",
        "registration_url",
        "event_type",
    ]
    items = [_serialize(r, fields) for r in rows]
    return {"items": items, "total": len(items)}


# --------------------------------------------------------
# Partners
# --------------------------------------------------------
@router.get("/partners")
async def list_partners(
    placement: str = Query("homepage"),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    Partner = _maybe_import("Partner")
    if Partner is None:
        return {"items": [], "total": 0}
    q = select(Partner)
    if hasattr(Partner, "is_active"):
        q = q.where(Partner.is_active == True)  # noqa: E712
    if hasattr(Partner, "placements"):
        # JSONB array contains check — best effort
        try:
            q = q.where(Partner.placements.contains([placement]))
        except Exception:
            pass
    elif hasattr(Partner, "placement"):
        q = q.where(Partner.placement == placement)
    if hasattr(Partner, "display_order"):
        q = q.order_by(Partner.display_order.asc())
    try:
        rows = (await apex_db.execute(q)).scalars().all()
    except Exception:
        rows = []
    fields = ["partner_id", "name", "website_url", "logo_path"]
    items = [_serialize(r, fields) for r in rows]
    return {"items": items, "total": len(items)}


# --------------------------------------------------------
# Newsletters (public) — list + detail
# --------------------------------------------------------
@router.get("/newsletters")
async def list_newsletters_public(
    limit: int = Query(6, ge=1, le=24),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    Newsletter = _maybe_import("Newsletter")
    if Newsletter is None:
        return {"items": [], "total": 0}

    rows = (
        (
            await apex_db.execute(
                select(Newsletter)
                .where(
                    Newsletter.status == "published",
                    Newsletter.is_public_visible == True,  # noqa: E712
                )
                .order_by(Newsletter.publication_month.desc())
                .limit(limit)
            )
        )
        .scalars()
        .all()
    )

    items = [
        {
            "newsletter_id": n.newsletter_id,
            "slug": n.slug,
            "title_en": n.title_en,
            "description_en": getattr(n, "description_en", None),
            "publication_month": (
                n.publication_month.isoformat() if n.publication_month else None
            ),
            "pdf_path": n.pdf_path,
            "thumbnail_path": getattr(n, "thumbnail_path", None),
            "is_featured": getattr(n, "is_featured", False),
            "published_at": n.published_at.isoformat() if n.published_at else None,
        }
        for n in rows
    ]
    return {"items": items, "total": len(items)}


@router.get("/newsletters/{slug}")
async def get_newsletter_public(
    slug: str,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    from fastapi import HTTPException

    Newsletter = _maybe_import("Newsletter")
    if Newsletter is None:
        raise HTTPException(status_code=404, detail="Newsletter not found")

    n = (
        await apex_db.execute(
            select(Newsletter).where(
                Newsletter.slug == slug,
                Newsletter.status == "published",
                Newsletter.is_public_visible == True,  # noqa: E712
            )
        )
    ).scalar_one_or_none()

    if n is None:
        raise HTTPException(status_code=404, detail="Newsletter not found")

    # best-effort download/view count bump
    try:
        n.download_count = (getattr(n, "download_count", 0) or 0) + 1
        await apex_db.commit()
        await apex_db.refresh(n)
    except Exception:
        await apex_db.rollback()

    return {
        "newsletter_id": n.newsletter_id,
        "slug": n.slug,
        "title_en": n.title_en,
        "title_rw": getattr(n, "title_rw", None),
        "title_fr": getattr(n, "title_fr", None),
        "description_en": getattr(n, "description_en", None),
        "publication_month": (
            n.publication_month.isoformat() if n.publication_month else None
        ),
        "pdf_path": n.pdf_path,
        "pdf_size_bytes": getattr(n, "pdf_size_bytes", None),
        "thumbnail_path": getattr(n, "thumbnail_path", None),
        "published_at": n.published_at.isoformat() if n.published_at else None,
    }
