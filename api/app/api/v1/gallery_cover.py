"""Step 15 (GUIDE-025): gallery covers.

- PUT /content/galleries/{id}/cover {"item_id": n | null}: staff choose which photo is the cover (null = automatic).
- GET /public/gallery-covers: {slug: image path} for every published gallery, so cards and the gallery page always
  have a cover: the chosen one, otherwise the first photo. Galleries with no photo at all are left out (the site
  then shows the PSF placeholder).
"""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_privilege
from app.db.apex_session import get_apex_db
from app.models import Account
from app.models.gallery import Gallery, GalleryItem

router = APIRouter(tags=["content"])


class CoverIn(BaseModel):
    item_id: int | None = None


@router.put("/content/galleries/{gallery_id}/cover")
async def set_cover(gallery_id: int, body: CoverIn, apex_db: AsyncSession = Depends(get_apex_db),
                    _: Account = Depends(require_privilege("post_edit"))):
    g = await apex_db.get(Gallery, gallery_id)
    if g is None:
        raise HTTPException(404, "Gallery not found")
    path = None
    if body.item_id is not None:
        item = await apex_db.get(GalleryItem, body.item_id)
        if item is None or item.gallery_id != gallery_id:
            raise HTTPException(404, "Photo not found in this gallery")
        path = item.image_path
    g.cover_image_path = path
    await apex_db.commit()
    return {"gallery_id": gallery_id, "cover_image_path": path}


@router.get("/public/gallery-covers")
async def public_covers(apex_db: AsyncSession = Depends(get_apex_db)) -> dict[str, str]:
    rows = (await apex_db.execute(
        select(Gallery.gallery_id, Gallery.slug, Gallery.cover_image_path)
        .where(Gallery.status == "published", Gallery.is_public_visible == True)  # noqa: E712
    )).all()
    out: dict[str, str] = {}
    missing = {}
    for gid, slug, cover in rows:
        if cover:
            out[slug] = cover
        else:
            missing[gid] = slug
    if missing:
        items = (await apex_db.execute(
            select(GalleryItem.gallery_id, GalleryItem.image_path)
            .where(GalleryItem.gallery_id.in_(list(missing)))
            .order_by(GalleryItem.gallery_id, GalleryItem.display_order, GalleryItem.item_id)
        )).all()
        for gid, path in items:
            out.setdefault(missing[gid], path)
    return out
