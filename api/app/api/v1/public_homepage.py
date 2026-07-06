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
# Banners
# --------------------------------------------------------
@router.get("/banners")
async def list_banners(
    placement: str = Query("homepage_hero"),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    Banner = _maybe_import("Banner")
    if Banner is None:
        return {"items": [], "total": 0}
    q = (
        select(Banner)
        .where(getattr(Banner, "placement", None) == placement)
        .where(getattr(Banner, "is_active", True) == True)  # noqa: E712
        .order_by(getattr(Banner, "display_order", Banner.banner_id).asc())
    )
    try:
        rows = (await apex_db.execute(q)).scalars().all()
    except Exception:
        rows = []
    fields = [
        "banner_id",
        "title",
        "subtitle",
        "eyebrow",
        "cta_primary_label",
        "cta_primary_url",
        "cta_secondary_label",
        "cta_secondary_url",
        "image_path",
        "display_order",
    ]
    items = [_serialize(r, fields) for r in rows]
    # Normalize title/subtitle field names for the frontend
    for it in items:
        it["title_en"] = it.get("title")
        it["subtitle_en"] = it.get("subtitle")
    return {"items": items, "total": len(items)}


# --------------------------------------------------------
# Posts (news / press releases)
# --------------------------------------------------------
@router.get("/posts")
async def list_posts(
    category: str | None = Query(None),
    limit: int = Query(10, ge=1, le=50),
    order: str = Query("published_desc"),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    Post = _maybe_import("Post") or _maybe_import("Article")
    if Post is None:
        return {"items": [], "total": 0}
    q = select(Post)
    if hasattr(Post, "status"):
        q = q.where(Post.status == "published")
    if category and hasattr(Post, "category"):
        q = q.where(Post.category == category)
    elif category and hasattr(Post, "category_slug"):
        q = q.where(Post.category_slug == category)
    if hasattr(Post, "published_at"):
        q = q.order_by(Post.published_at.desc())
    q = q.limit(limit)
    try:
        rows = (await apex_db.execute(q)).scalars().all()
    except Exception:
        rows = []
    fields = [
        "post_id",
        "slug",
        "title_en",
        "title",
        "excerpt",
        "cover_image_path",
        "category_label",
        "category",
        "published_at",
        "author_name",
    ]
    items = [_serialize(r, fields) for r in rows]
    return {"items": items, "total": len(items)}


@router.get("/posts/{slug}")
async def get_post(
    slug: str,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    Post = _maybe_import("Post") or _maybe_import("Article")
    if Post is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Post not found")

    q = select(Post).where(Post.slug == slug)
    if hasattr(Post, "status"):
        q = q.where(Post.status == "published")

    try:
        row = (await apex_db.execute(q)).scalar_one_or_none()
    except Exception:
        row = None

    if row is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Post not found")

    fields = [
        "post_id",
        "slug",
        "title_en",
        "title",
        "excerpt",
        "body_en",
        "body",
        "cover_image_path",
        "category_label",
        "category",
        "published_at",
        "author_name",
    ]
    return _serialize(row, fields)


@router.get("/posts/{slug}")
async def get_post(
    slug: str,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    Post = _maybe_import("Post") or _maybe_import("Article")
    if Post is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Post not found")

    q = select(Post).where(Post.slug == slug)
    if hasattr(Post, "status"):
        q = q.where(Post.status == "published")

    try:
        row = (await apex_db.execute(q)).scalar_one_or_none()
    except Exception:
        row = None

    if row is None:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Post not found")

    fields = [
        "post_id",
        "slug",
        "title_en",
        "title",
        "excerpt",
        "body_en",
        "body",
        "cover_image_path",
        "category_label",
        "category",
        "published_at",
        "author_name",
    ]
    return _serialize(row, fields)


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
