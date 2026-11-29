import re
from datetime import datetime

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import BigInteger, Boolean, DateTime, Integer, String, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped, mapped_column

from app.common.media import MediaError, save_image
from app.db.apex_base import ApexBase
from app.db.engines import get_apex_db
from app.models import Account
from app.modules.rbac import require_privilege

admin = APIRouter(prefix="/content/posters", tags=["posters-admin"])
public = APIRouter(prefix="/public/posters", tags=["posters-public"])
Manage = Depends(require_privilege("post_create"))
SLUG = r"^[a-z0-9]+(-[a-z0-9]+)*$"


class Poster(ApexBase):
    __tablename__ = "posters"
    poster_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True)
    kicker: Mapped[str] = mapped_column(String(80), default="")
    title: Mapped[str] = mapped_column(String(120))
    subtitle: Mapped[str] = mapped_column(String(240), default="")
    date_text: Mapped[str] = mapped_column(String(120), default="")
    venue: Mapped[str] = mapped_column(String(160), default="")
    contact_text: Mapped[str] = mapped_column(String(200), default="")
    cta_text: Mapped[str] = mapped_column(String(60), default="")
    cta_url: Mapped[str] = mapped_column(String(300), default="")
    theme: Mapped[str] = mapped_column(String(10), default="green")
    layout: Mapped[str] = mapped_column(String(10), default="bold")
    image_path: Mapped[str | None] = mapped_column(String(500))
    event_id: Mapped[int | None] = mapped_column(BigInteger)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)
    download_count: Mapped[int] = mapped_column(Integer, default=0)
    created_by_user_id: Mapped[int | None] = mapped_column(BigInteger)
    created_by_name_cached: Mapped[str | None] = mapped_column(String(300))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class PosterIn(BaseModel):
    slug: str = Field(min_length=3, max_length=120, pattern=SLUG)
    kicker: str = Field("", max_length=80)
    title: str = Field(min_length=3, max_length=120)
    subtitle: str = Field("", max_length=240)
    date_text: str = Field("", max_length=120)
    venue: str = Field("", max_length=160)
    contact_text: str = Field("", max_length=200)
    cta_text: str = Field("", max_length=60)
    cta_url: str = Field("", max_length=300)
    theme: str = Field("green", pattern="^(green|deep|orange|night|sand)$")
    layout: str = Field("bold", pattern="^(bold|split|minimal)$")
    image_path: str | None = Field(None, max_length=500, pattern=r"^/uploads/[A-Za-z0-9/_.-]+$")
    event_id: int | None = Field(None, gt=0)
    is_published: bool = False

    @field_validator("cta_url")
    @classmethod
    def _url(cls, v: str) -> str:
        if v and not re.match(r"^(https://|/)[^\s<>\"']*$", v):
            raise ValueError("Use an https:// link or a site path starting with /")
        return v


FIELDS = list(PosterIn.model_fields)


def _out(p: Poster) -> dict:
    return {"poster_id": p.poster_id, **{k: getattr(p, k) for k in FIELDS}, "download_count": p.download_count, "updated_at": p.updated_at}


@admin.get("")
async def list_posters(_: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    rows = (await db.execute(select(Poster).order_by(Poster.updated_at.desc()))).scalars().all()
    return {"items": [_out(p) for p in rows]}


async def _save(db: AsyncSession, p: Poster, body: PosterIn) -> dict:
    for k, v in body.model_dump().items():
        setattr(p, k, v)
    db.add(p)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="Another poster already uses this address")
    await db.refresh(p)
    return _out(p)


@admin.post("", status_code=201)
async def create_poster(body: PosterIn, actor: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    return await _save(db, Poster(created_by_user_id=actor.user_id, created_by_name_cached=actor.full_name), body)


@admin.put("/{poster_id}")
async def update_poster(poster_id: int, body: PosterIn, _: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    p = await db.get(Poster, poster_id)
    if p is None:
        raise HTTPException(status_code=404, detail="Poster not found")
    return await _save(db, p, body)


@admin.delete("/{poster_id}")
async def delete_poster(poster_id: int, _: Account = Manage, db: AsyncSession = Depends(get_apex_db)):
    p = await db.get(Poster, poster_id)
    if p is None:
        raise HTTPException(status_code=404, detail="Poster not found")
    await db.delete(p)
    await db.commit()
    return {"ok": True}


@admin.post("/images")
async def upload_poster_image(file: UploadFile = File(...), _: Account = Manage):
    try:
        path, w, h, size = save_image(await file.read(), kind="posters", max_width=1600, max_height=1600)
    except MediaError as e:
        raise HTTPException(status_code=422, detail=str(e))
    return {"path": path, "width": w, "height": h, "bytes": size}


async def _published(db: AsyncSession, slug: str) -> Poster:
    if not re.fullmatch(SLUG[1:-1], slug):
        raise HTTPException(status_code=404, detail="Poster not found")
    p = (await db.execute(select(Poster).where(Poster.slug == slug, Poster.is_published.is_(True)))).scalar_one_or_none()
    if p is None:
        raise HTTPException(status_code=404, detail="Poster not found")
    return p


@public.get("")
async def public_posters(event_id: int | None = None, db: AsyncSession = Depends(get_apex_db)):
    """Published posters, newest first; ?event_id= gives the posters linked to one event (shown on its page)."""
    q = select(Poster).where(Poster.is_published.is_(True))
    if event_id:
        q = q.where(Poster.event_id == event_id)
    rows = (await db.execute(q.order_by(Poster.updated_at.desc()).limit(24))).scalars().all()
    return {"items": [_out(p) for p in rows]}


@public.get("/{slug}")
async def public_poster(slug: str, db: AsyncSession = Depends(get_apex_db)):
    return _out(await _published(db, slug))


@public.post("/{slug}/download")
async def count_download(slug: str, db: AsyncSession = Depends(get_apex_db)):
    p = await _published(db, slug)
    await db.execute(update(Poster).where(Poster.poster_id == p.poster_id).values(download_count=Poster.download_count + 1))
    await db.commit()
    return {"ok": True}
