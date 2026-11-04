from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.apex_session import get_apex_db
from app.models import Article, ArticleCategory, Partner, Newsletter
from app.schemas.events import PublicEventDetail
from app.services.events import get_public_event_by_slug, list_public_events

router = APIRouter(prefix="/public", tags=["public-homepage"])
_iso = lambda v: v.isoformat() if v else None
_PUB = lambda M: (M.status == "published", M.is_public_visible == True)  # noqa: E712


def _card(a):
    return {
        "article_id": a.article_id,
        "slug": a.slug,
        "title_en": a.title_en,
        "title_rw": a.title_rw,
        "title_fr": a.title_fr,
        "excerpt_en": a.excerpt_en,
        "featured_image_path": a.featured_image_path,
        "category_id": a.category_id,
        "tags": a.tags or [],
        "author_name_cached": a.author_name_cached,
        "published_at": _iso(a.published_at),
        "view_count": a.view_count or 0,
    }


@router.get("/posts")
async def list_posts(
    category: str | None = Query(None),
    limit: int = Query(12, ge=1, le=15),
    page: int = Query(1, ge=1),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    f = list(_PUB(Article))
    if category:
        cid = (
            await apex_db.execute(
                select(ArticleCategory.category_id).where(
                    ArticleCategory.slug == category
                )
            )
        ).scalar_one_or_none()
        if cid is not None:
            f.append(Article.category_id == cid)
    total = (
        await apex_db.execute(select(func.count(Article.article_id)).where(and_(*f)))
    ).scalar_one()
    rows = (
        (
            await apex_db.execute(
                select(Article)
                .where(and_(*f))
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
    return {
        "items": [_card(a) for a in rows],
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit if total else 0,
    }


@router.get("/posts/{slug}")
async def get_post(slug: str, apex_db: AsyncSession = Depends(get_apex_db)):
    a = (
        await apex_db.execute(
            select(Article).where(Article.slug == slug, *_PUB(Article))
        )
    ).scalar_one_or_none()
    if a is None:
        raise HTTPException(status_code=404, detail="Article not found")
    try:
        a.view_count = (a.view_count or 0) + 1
        await apex_db.commit()
        await apex_db.refresh(a)
    except Exception:
        await apex_db.rollback()
    cat_slug = cat_label = None
    related = []
    if a.category_id:
        cat = (
            await apex_db.execute(
                select(ArticleCategory).where(
                    ArticleCategory.category_id == a.category_id
                )
            )
        ).scalar_one_or_none()
        if cat:
            cat_slug, cat_label = cat.slug, cat.name_en
        rel = (
            (
                await apex_db.execute(
                    select(Article)
                    .where(
                        Article.category_id == a.category_id,
                        Article.article_id != a.article_id,
                        *_PUB(Article)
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
                "excerpt_en": r.excerpt_en,
                "featured_image_path": r.featured_image_path,
                "published_at": _iso(r.published_at),
            }
            for r in rel
        ]
    d = _card(a)
    d.update(
        body_en=a.body_en,
        body_rw=a.body_rw,
        body_fr=a.body_fr,
        featured_image_alt_en=a.featured_image_alt_en,
        category_slug=cat_slug,
        category_label=cat_label,
        related=related,
    )
    return d


@router.get("/events")
async def list_events(
    status: str = Query("upcoming", pattern="^(all|upcoming|past|featured)$"),
    limit: int = Query(10, ge=1, le=100),
    event_type: str | None = None,
    series: str | None = None,
    featured: bool = Query(False),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    rows = await list_public_events(
        apex_db,
        status=status,
        event_type=event_type,
        series=series,
        featured_only=featured,
        limit=limit,
    )
    items = [
        {
            "event_id": e.event_id,
            "slug": e.slug,
            "title_en": e.title_en,
            "title": e.title_en,
            "subtitle_en": e.subtitle_en,
            "subtitle": e.subtitle_en,
            "starts_at": _iso(e.starts_at),
            "start_at": _iso(e.starts_at),
            "ends_at": _iso(e.ends_at),
            "end_at": _iso(e.ends_at),
            "location_name": e.location_name,
            "venue": e.location_name,
            "cover_image_path": e.cover_image_path,
            "registration_url": e.registration_url,
            "event_type": e.event_type,
            "series": e.series,
            "is_featured": e.is_featured,
        }
        for e in rows
    ]
    return {"items": items, "total": len(items)}


@router.get("/events/{slug}", response_model=PublicEventDetail)
async def get_event(slug: str, apex_db: AsyncSession = Depends(get_apex_db)):
    return PublicEventDetail.model_validate(
        await get_public_event_by_slug(apex_db, slug)
    )


@router.get("/partners")
async def list_partners(
    placement: str = Query("homepage"), apex_db: AsyncSession = Depends(get_apex_db)
):
    rows = (
        (
            await apex_db.execute(
                select(Partner)
                .where(Partner.is_active == True)
                .order_by(Partner.display_order.asc(), Partner.name.asc())
            )
        )
        .scalars()
        .all()
    )  # noqa: E712
    items = [
        {
            "partner_id": p.partner_id,
            "name": p.name,
            "website_url": p.website_url,
            "logo_path": p.logo_path,
            "category": p.category,
        }
        for p in rows
    ]
    return {"items": items, "total": len(items)}


@router.get("/newsletters")
async def list_newsletters_public(
    limit: int = Query(6, ge=1, le=24), apex_db: AsyncSession = Depends(get_apex_db)
):
    rows = (
        (
            await apex_db.execute(
                select(Newsletter)
                .where(*_PUB(Newsletter))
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
            "description_en": n.description_en,
            "publication_month": _iso(n.publication_month),
            "pdf_path": n.pdf_path,
            "thumbnail_path": n.thumbnail_path,
            "is_featured": n.is_featured,
            "published_at": _iso(n.published_at),
        }
        for n in rows
    ]
    return {"items": items, "total": len(items)}


@router.get("/newsletters/{slug}")
async def get_newsletter_public(
    slug: str, apex_db: AsyncSession = Depends(get_apex_db)
):
    n = (
        await apex_db.execute(
            select(Newsletter).where(Newsletter.slug == slug, *_PUB(Newsletter))
        )
    ).scalar_one_or_none()
    if n is None:
        raise HTTPException(status_code=404, detail="Newsletter not found")
    try:
        n.download_count = (n.download_count or 0) + 1
        await apex_db.commit()
        await apex_db.refresh(n)
    except Exception:
        await apex_db.rollback()
    return {
        "newsletter_id": n.newsletter_id,
        "slug": n.slug,
        "title_en": n.title_en,
        "title_rw": n.title_rw,
        "title_fr": n.title_fr,
        "description_en": n.description_en,
        "publication_month": _iso(n.publication_month),
        "pdf_path": n.pdf_path,
        "pdf_size_bytes": n.pdf_size_bytes,
        "thumbnail_path": n.thumbnail_path,
        "published_at": _iso(n.published_at),
    }
