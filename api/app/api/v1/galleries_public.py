from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.schemas import GalleryItemPublic
from app.schemas.galleries import (
    PublicGalleryCard,
    PublicGalleryList,
    PublicGalleryDetail,
)
from app.services.galleries import list_public_galleries, get_public_gallery_by_slug

router = APIRouter(prefix="/public/galleries", tags=["public-galleries"])


@router.get("", response_model=PublicGalleryList)
async def public_galleries(
    featured: bool = Query(False),
    limit: int = Query(60, ge=1, le=100),
    apex_db: AsyncSession = Depends(get_apex_db),
):
    rows = await list_public_galleries(apex_db, featured_only=featured, limit=limit)
    items = []
    for g, count in rows:
        d = {
            "gallery_id": g.gallery_id,
            "slug": g.slug,
            "title_en": g.title_en,
            "description_en": g.description_en,
            "cover_image_path": g.cover_image_path,
            "is_featured": g.is_featured,
            "item_count": count,
        }
        items.append(PublicGalleryCard.model_validate(d))
    return PublicGalleryList(items=items, total=len(items))


@router.get("/{slug}", response_model=PublicGalleryDetail)
async def public_gallery_detail(
    slug: str,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    g, items = await get_public_gallery_by_slug(apex_db, slug)
    if g is None:
        raise HTTPException(status_code=404, detail="Gallery not found")
    d = {
        "gallery_id": g.gallery_id,
        "slug": g.slug,
        "title_en": g.title_en,
        "description_en": g.description_en,
        "cover_image_path": g.cover_image_path,
        "is_featured": g.is_featured,
        "items": [GalleryItemPublic.model_validate(i) for i in items],
    }
    return PublicGalleryDetail.model_validate(d)
