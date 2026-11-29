import re
from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field, HttpUrl, field_validator
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.common.media import MediaError, save_image
from app.db.engines import get_apex_db
from app.models import Account
from app.models.story import SuccessStory
from app.modules.rbac import require_privilege
from app.services.public_endpoints import fetch_public_testimonials

admin = APIRouter(prefix="/content/stories", tags=["stories-admin"])
public = APIRouter(prefix="/public/stories", tags=["stories-public"])
Manage = Depends(require_privilege("story_manage"))
SLUG = r"^[a-z0-9]+(-[a-z0-9]+)*$"


class Impact(BaseModel):
    value: str = Field(min_length=1, max_length=30)
    label: str = Field(min_length=2, max_length=80)


class StoryIn(BaseModel):
    slug: str = Field(min_length=3, max_length=120, pattern=SLUG)
    title_en: str = Field(min_length=3, max_length=200)
    title_rw: str | None = Field(None, max_length=200)
    title_fr: str | None = Field(None, max_length=200)
    person_name: str = Field(min_length=2, max_length=150)
    person_role: str | None = Field(None, max_length=150)
    organization: str = Field(min_length=2, max_length=200)
    location: str | None = Field(None, max_length=120)
    cluster_code: str | None = Field(None, max_length=20)
    quote_en: str = Field(min_length=10, max_length=600)
    quote_rw: str | None = Field(None, max_length=600)
    quote_fr: str | None = Field(None, max_length=600)
    story_en: str = Field("", max_length=20000)
    story_rw: str | None = Field(None, max_length=20000)
    story_fr: str | None = Field(None, max_length=20000)
    impact: list[Impact] = Field(default_factory=list, max_length=4)
    cover_image_path: str | None = Field(None, max_length=500, pattern=r"^/uploads/[A-Za-z0-9/_.-]+$")
    person_photo_path: str | None = Field(None, max_length=500, pattern=r"^/uploads/[A-Za-z0-9/_.-]+$")
    video_url: HttpUrl | None = None
    status: Literal["draft", "published", "archived"] = "draft"
    is_featured: bool = False

    @field_validator("video_url")
    @classmethod
    def _video(cls, v):
        if v and not re.search(r"(youtube\.com|youtu\.be|vimeo\.com)$", v.host or ""):
            raise ValueError("Use a YouTube or Vimeo link")
        return v


FIELDS = [c for c in StoryIn.model_fields]


def _out(s: SuccessStory, *, full: bool = True) -> dict:
    d = {k: getattr(s, k) for k in ["story_id", *FIELDS, "published_at", "view_count", "updated_at"]}
    if not full:
        for k in ("story_rw", "story_fr", "story_en"):
            d.pop(k)
    return d


@admin.get("")
async def list_stories(_: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    rows = (await db.execute(select(SuccessStory).order_by(SuccessStory.updated_at.desc()))).scalars().all()
    return {"items": [_out(s, full=False) for s in rows]}


@admin.get("/{story_id}")
async def get_story(story_id: int, _: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    s = await db.get(SuccessStory, story_id)
    if s is None:
        raise HTTPException(status_code=404, detail="Story not found")
    return _out(s)


async def _save(db: AsyncSession, s: SuccessStory, body: StoryIn) -> dict:
    data = body.model_dump()
    data["impact"] = [i.model_dump() for i in body.impact]
    data["video_url"] = str(body.video_url) if body.video_url else None
    if data["status"] == "published" and not s.published_at:
        s.published_at = datetime.now(timezone.utc)
    for k, v in data.items():
        setattr(s, k, v)
    db.add(s)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Another story already uses this address")
    await db.refresh(s)
    return _out(s)


@admin.post("", status_code=201)
async def create_story(body: StoryIn, actor: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    return await _save(db, SuccessStory(created_by_user_id=actor.user_id, created_by_name_cached=actor.full_name), body)


@admin.put("/{story_id}")
async def update_story(story_id: int, body: StoryIn, _: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    s = await db.get(SuccessStory, story_id)
    if s is None:
        raise HTTPException(status_code=404, detail="Story not found")
    return await _save(db, s, body)


@admin.delete("/{story_id}")
async def delete_story(story_id: int, _: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    s = await db.get(SuccessStory, story_id)
    if s is None:
        raise HTTPException(status_code=404, detail="Story not found")
    await db.delete(s)
    await db.commit()
    return {"ok": True}


@admin.post("/images")
async def upload_story_image(file: UploadFile = File(...), _: Account = Manage):
    try:
        path, w, h, size = save_image(await file.read(), kind="stories", max_width=1600, max_height=1200)
    except MediaError as e:
        raise HTTPException(status_code=422, detail=str(e))
    return {"path": path, "width": w, "height": h, "bytes": size}


PUBLISHED = SuccessStory.status == "published"


@public.get("")
async def public_stories(db: AsyncSession = Depends(get_apex_db), limit: int = Query(24, ge=1, le=60),
                         testimonials: int = Query(12, ge=0, le=40)):
    rows = (await db.execute(select(SuccessStory).where(PUBLISHED)
                             .order_by(SuccessStory.is_featured.desc(), SuccessStory.published_at.desc()).limit(limit))).scalars().all()
    return {"stories": [_out(s, full=False) for s in rows],
            "testimonials": await fetch_public_testimonials(db, limit=testimonials) if testimonials else []}


@public.get("/{slug}")
async def public_story(slug: str, db: AsyncSession = Depends(get_apex_db)):
    if not re.fullmatch(SLUG[1:-1], slug):
        raise HTTPException(status_code=404, detail="Story not found")
    s = (await db.execute(select(SuccessStory).where(SuccessStory.slug == slug, PUBLISHED))).scalar_one_or_none()
    if s is None:
        raise HTTPException(status_code=404, detail="Story not found")
    more = (await db.execute(select(SuccessStory).where(PUBLISHED, SuccessStory.story_id != s.story_id)
                             .order_by(SuccessStory.published_at.desc()).limit(3))).scalars().all()
    return {**_out(s), "more": [_out(m, full=False) for m in more]}
