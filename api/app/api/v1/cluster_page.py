"""Step 16 (GUIDE-026): the 5 cluster pages, edited in one uniform way.

Staff (cluster_manage):
  GET  /content/cluster-pages                     the 5 clusters (no create: PSF has exactly 5); syncs leaders first
  GET  /content/cluster-pages/{id}                one cluster: texts, links, detected head and chair, leader history
  PUT  /content/cluster-pages/{id}                tagline, short description, Markdown content, website, "more info"
  POST /content/cluster-pages/{id}/sync-leader    take the current head from staff accounts (position "Head of … Cluster")
  POST /content/cluster-pages/{id}/past-leaders   add a former head (name, title, from, to)
  DELETE /content/cluster-pages/{id}/past-leaders/{leader_id}
Public:
  GET  /public/cluster-extras/{slug}              head + chairperson (live from accounts), last 3 former heads with how long
                                                  they led, website and "more info" link

Leaders follow the staff accounts: when HR gives someone the "Head of Industry Cluster" position, the page shows them;
the previous head moves to "Former heads" with the dates (sync runs when staff open Clusters, or on the button).
"""
from __future__ import annotations

import datetime as dt
import re

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_privilege
from app.db.apex_session import get_apex_db
from app.db.session import get_db
from app.models import Account
from app.models.cluster import Cluster, ClusterLeader

router = APIRouter(tags=["content"])

KEYWORD = {"AGRI": "agri", "INDUSTRY": "industr", "SERVICE": "servic", "TRADE": "trade", "SPECIALIZED": "speciali"}
URL = re.compile(r"^https?://[^\s]+$")


def _now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _kw(c: Cluster) -> str:
    return KEYWORD.get((c.cluster_code or "").upper(), (c.slug or "")[:6].lower())


async def _people(adb: AsyncSession, kw: str) -> dict:
    """Active staff holding the head / chairperson position of this cluster (from the accounts database)."""
    rows = (await adb.execute(text(
        "SELECT a.user_id, a.username, trim(coalesce(a.firstname,'') || ' ' || coalesce(a.lastname,'')) AS name, "
        "       p.position_name, a.profile_photo_path, a.updated_at "
        "FROM accounts a JOIN positions p ON p.position_code = a.position_code "
        "WHERE a.status = 'active' AND lower(p.position_name) LIKE '%cluster%' AND lower(p.position_name) LIKE :kw "
        "ORDER BY a.user_id"), {"kw": f"%{kw}%"})).mappings().all()
    head = next((dict(r) for r in rows if "head" in r["position_name"].lower()), None)
    chair = next((dict(r) for r in rows if "chair" in r["position_name"].lower()), None)
    return {"head": head, "chair": chair}


def _dur(start: dt.date | None, end: dt.date | None) -> str:
    if not start:
        return ""
    end = end or dt.date.today()
    months = max(0, (end.year - start.year) * 12 + end.month - start.month)
    y, m = divmod(months, 12)
    parts = ([f"{y} yr{'s' if y != 1 else ''}"] if y else []) + ([f"{m} mo{'s' if m != 1 else ''}"] if m else [])
    return " ".join(parts) or "less than a month"


def _leader(row: ClusterLeader) -> dict:
    return {"leader_id": row.leader_id, "name": row.staff_name_cached, "title": row.title,
            "organization": row.organization, "photo": row.staff_photo_path, "staff_user_id": row.staff_user_id,
            "term_start": row.term_start.isoformat() if row.term_start else None,
            "term_end": row.term_end.isoformat() if row.term_end else None, "is_current": row.is_current,
            "duration": _dur(row.term_start, row.term_end)}


async def _sync(db: AsyncSession, adb: AsyncSession, c: Cluster) -> bool:
    """Make cluster_leaders follow the account that holds the head position. Returns True when something changed."""
    head = (await _people(adb, _kw(c)))["head"]
    cur = (await db.execute(select(ClusterLeader).where(ClusterLeader.cluster_id == c.cluster_id,
                                                        ClusterLeader.is_current.is_(True)))).scalar_one_or_none()
    today = dt.date.today()
    if head and cur and cur.staff_user_id == head["user_id"]:
        changed = (cur.staff_name_cached, cur.title, cur.staff_photo_path) != (head["name"], head["position_name"], head["profile_photo_path"])
        cur.staff_name_cached, cur.title, cur.staff_photo_path = head["name"], head["position_name"], head["profile_photo_path"]
        return changed
    if cur and (head is None or cur.staff_user_id != head["user_id"]):
        cur.is_current = False
        cur.term_end = max(today, cur.term_start)
        await db.flush()
    if head:
        db.add(ClusterLeader(cluster_id=c.cluster_id, staff_user_id=head["user_id"], staff_name_cached=head["name"],
                             staff_position_cached=head["position_name"], staff_photo_path=head["profile_photo_path"],
                             title=head["position_name"], term_start=today, is_current=True, extra_metadata={"source": "accounts"},
                             created_at=_now(), updated_at=_now()))
    return bool(cur or head)


async def _get(db: AsyncSession, cid: int) -> Cluster:
    c = await db.get(Cluster, cid)
    if c is None:
        raise HTTPException(404, "Cluster not found")
    return c


def _links(c: Cluster) -> dict:
    m = c.extra_metadata or {}
    return {"website_url": m.get("website_url") or None, "show_more_info": bool(m.get("show_more_info")),
            "more_info_url": m.get("more_info_url") or None, "more_info_label": m.get("more_info_label") or None}


async def _history(db: AsyncSession, cid: int) -> list[dict]:
    rows = (await db.execute(select(ClusterLeader).where(ClusterLeader.cluster_id == cid)
                             .order_by(ClusterLeader.is_current.desc(), ClusterLeader.term_start.desc()))).scalars().all()
    return [_leader(r) for r in rows]


@router.get("/content/cluster-pages")
async def list_pages(db: AsyncSession = Depends(get_apex_db), adb: AsyncSession = Depends(get_db),
                     _: Account = Depends(require_privilege("cluster_manage"))):
    cs = (await db.execute(select(Cluster).order_by(Cluster.display_order, Cluster.cluster_id))).scalars().all()
    for c in cs:
        await _sync(db, adb, c)
    await db.commit()
    out = []
    for c in cs:
        hist = await _history(db, c.cluster_id)
        cur = next((h for h in hist if h["is_current"]), None)
        out.append({"cluster_id": c.cluster_id, "code": c.cluster_code, "slug": c.slug, "name": c.name_en,
                    "tagline": c.tagline_en, "description": c.description_en, "cover": c.cover_image_path,
                    "has_content": bool((c.content_en or "").strip()), "status": c.status,
                    "accent": (c.extra_metadata or {}).get("color_accent"), "head": cur, **_links(c),
                    "updated_at": c.updated_at.isoformat() if c.updated_at else None})
    return out


@router.get("/content/cluster-pages/{cid}")
async def get_page(cid: int, db: AsyncSession = Depends(get_apex_db), adb: AsyncSession = Depends(get_db),
                   _: Account = Depends(require_privilege("cluster_manage"))):
    c = await _get(db, cid)
    if await _sync(db, adb, c):
        await db.commit()
    ppl = await _people(adb, _kw(c))
    return {"cluster_id": c.cluster_id, "code": c.cluster_code, "slug": c.slug, "name": c.name_en,
            "tagline_en": c.tagline_en, "description_en": c.description_en, "content_en": c.content_en,
            "cover": c.cover_image_path, **_links(c),
            "detected_head": ppl["head"] and {k: ppl["head"][k] for k in ("user_id", "name", "position_name")},
            "detected_chair": ppl["chair"] and {k: ppl["chair"][k] for k in ("user_id", "name", "position_name")},
            "leaders": await _history(db, cid)}


class PageIn(BaseModel):
    tagline_en: str | None = Field(default=None, max_length=300)
    description_en: str | None = Field(default=None, max_length=2000)
    content_en: str | None = Field(default=None, max_length=60000)
    website_url: str | None = Field(default=None, max_length=300)
    show_more_info: bool = False
    more_info_url: str | None = Field(default=None, max_length=300)
    more_info_label: str | None = Field(default=None, max_length=60)

    @field_validator("website_url", "more_info_url")
    @classmethod
    def _url(cls, v):
        v = (v or "").strip()
        if v and not URL.match(v):
            raise ValueError("must start with http:// or https://")
        return v or None


@router.put("/content/cluster-pages/{cid}")
async def save_page(cid: int, body: PageIn, db: AsyncSession = Depends(get_apex_db),
                    _: Account = Depends(require_privilege("cluster_manage"))):
    c = await _get(db, cid)
    c.tagline_en = (body.tagline_en or "").strip() or None
    c.description_en = (body.description_en or "").strip() or None
    c.content_en = (body.content_en or "").strip() or None
    m = dict(c.extra_metadata or {})
    m.update(website_url=body.website_url, show_more_info=body.show_more_info, more_info_url=body.more_info_url,
             more_info_label=(body.more_info_label or "").strip() or None)
    c.extra_metadata = m
    await db.commit()
    return {"ok": True, "slug": c.slug}


@router.post("/content/cluster-pages/{cid}/sync-leader")
async def sync_leader(cid: int, db: AsyncSession = Depends(get_apex_db), adb: AsyncSession = Depends(get_db),
                      _: Account = Depends(require_privilege("cluster_manage"))):
    c = await _get(db, cid)
    await _sync(db, adb, c)
    await db.commit()
    return {"leaders": await _history(db, cid)}


class PastIn(BaseModel):
    name: str = Field(min_length=3, max_length=300)
    title: str = Field(default="Head of Cluster", max_length=200)
    organization: str | None = Field(default=None, max_length=200)
    term_start: dt.date
    term_end: dt.date

    @field_validator("term_end")
    @classmethod
    def _order(cls, v, info):
        s = info.data.get("term_start")
        if s and v < s:
            raise ValueError("'to' is before 'from'")
        if v > dt.date.today():
            raise ValueError("a former head's term ends in the past")
        return v


@router.post("/content/cluster-pages/{cid}/past-leaders", status_code=201)
async def add_past(cid: int, body: PastIn, db: AsyncSession = Depends(get_apex_db),
                   _: Account = Depends(require_privilege("cluster_manage"))):
    await _get(db, cid)
    db.add(ClusterLeader(cluster_id=cid, staff_name_cached=body.name.strip(), title=body.title.strip(),
                         organization=(body.organization or "").strip() or None, term_start=body.term_start,
                         term_end=body.term_end, is_current=False, extra_metadata={"source": "manual"},
                         created_at=_now(), updated_at=_now()))
    await db.commit()
    return {"leaders": await _history(db, cid)}


@router.delete("/content/cluster-pages/{cid}/past-leaders/{lid}")
async def delete_past(cid: int, lid: int, db: AsyncSession = Depends(get_apex_db),
                      _: Account = Depends(require_privilege("cluster_manage"))):
    row = await db.get(ClusterLeader, lid)
    if row is None or row.cluster_id != cid:
        raise HTTPException(404, "Leader not found")
    if row.is_current:
        raise HTTPException(409, "The current head follows the staff accounts: change the position in HR instead.")
    await db.delete(row)
    await db.commit()
    return {"leaders": await _history(db, cid)}


@router.get("/public/cluster-extras/{slug}")
async def public_extras(slug: str, db: AsyncSession = Depends(get_apex_db), adb: AsyncSession = Depends(get_db)):
    c = (await db.execute(select(Cluster).where(Cluster.slug == slug, Cluster.status == "active"))).scalar_one_or_none()
    if c is None:
        raise HTTPException(404, "Cluster not found")
    ppl = await _people(adb, _kw(c))
    hist = await _history(db, c.cluster_id)
    cur = next((h for h in hist if h["is_current"]), None)

    def pub(p, since=None):
        if not p:
            return None
        return {"name": p["name"], "title": p["position_name"], "photo": p["profile_photo_path"], "username": p["username"],
                "since": since, "duration": _dur(dt.date.fromisoformat(since), None) if since else None}

    since = cur["term_start"] if cur and ppl["head"] and cur["staff_user_id"] == ppl["head"]["user_id"] else None
    past = [h for h in hist if not h["is_current"] and h["term_end"]]
    past.sort(key=lambda h: h["term_end"], reverse=True)
    return {"head": pub(ppl["head"], since), "chair": pub(ppl["chair"]),
            "past": [{k: h[k] for k in ("name", "title", "organization", "photo", "term_start", "term_end", "duration")}
                     for h in past[:3]], **_links(c)}
