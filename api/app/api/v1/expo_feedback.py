"""Step 16 (GUIDE-026): feedback from visitors and exhibitors on exhibitions that are on now or coming up.
GUIDE-030: open for EVERY published event (NBF, GBF, forums, conferences…), with a QR code on the event page.

Public:
  POST /public/expo-feedback/{slug}     kind, message, rating 1-5, optional name / e-mail / phone / organization, role.
                                        Only for published exhibitions (expo types) from 60 days before the start until
                                        30 days after the end. 5 per address per hour; hidden "website" field traps bots.
Staff with event_feedback_view (Super Admin, Regional Managers, anyone granted it), one event at a time so nothing loads all at once:
  GET   /admin/expo-feedback/expos      the exhibitions that have feedback (or are open now), with new/total counts
  GET   /admin/expo-feedback?event_id=&status=&kind=&page=&size=
  PATCH /admin/expo-feedback/{id}       status (new / read / done / spam) and a staff note
"""
from __future__ import annotations

import hashlib
import time

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, require_privilege
from app.core.config import settings
from app.db.apex_session import get_apex_db
from app.models import Account

router = APIRouter(tags=["events"])
EXPO_TYPES = ("exhibition", "ritf_expo")
_HITS: dict[str, list[float]] = {}


class FeedbackIn(BaseModel):
    kind: str = Field(default="idea", pattern="^(idea|praise|problem|question|exhibitor)$")
    rating: int | None = Field(default=None, ge=1, le=5)
    message: str = Field(min_length=5, max_length=3000)
    name: str | None = Field(default=None, max_length=150)
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=40)
    organization: str | None = Field(default=None, max_length=200)
    role: str = Field(default="visitor", pattern="^(visitor|exhibitor|partner|other)$")
    website: str | None = Field(default=None, max_length=200)    # honeypot: people never fill it


def _clean(v):
    v = (v or "").strip()
    return v or None


@router.post("/public/expo-feedback/{slug}", status_code=201)
async def give_feedback(slug: str, body: FeedbackIn, request: Request, db: AsyncSession = Depends(get_apex_db)):
    if body.website:
        return {"ok": True, "message": "Thank you for your feedback."}
    ip = get_client_ip(request) or "unknown"
    now = time.monotonic()
    recent = [t for t in _HITS.get(ip, []) if now - t < 3600]
    if len(recent) >= 5:
        raise HTTPException(429, "Thank you! You have sent several messages already; please try again later.")
    ev = (await db.execute(text(
        "SELECT event_id, title_en FROM events WHERE slug = :s AND status = 'published' AND is_publicly_visible "
        "AND starts_at <= now() + interval '60 days' "
        "AND coalesce(ends_at, starts_at) >= now() - interval '30 days'"), {"s": slug})).first()
    if ev is None:
        raise HTTPException(404, "Feedback is open from 60 days before an event until 30 days after it.")
    salt = settings.SECRET_KEY
    await db.execute(text(
        "INSERT INTO expo_feedback (event_id, kind, rating, message, name, email, phone, organization, role, ip_hash) "
        "VALUES (:e, :k, :r, :m, :n, :em, :p, :o, :ro, :ip)"),
        {"e": ev.event_id, "k": body.kind, "r": body.rating, "m": body.message.strip(), "n": _clean(body.name),
         "em": _clean(str(body.email) if body.email else None), "p": _clean(body.phone), "o": _clean(body.organization),
         "ro": body.role, "ip": hashlib.sha256(f"{salt}:{ip}".encode()).hexdigest()[:32]})
    await db.commit()
    _HITS[ip] = recent + [now]
    return {"ok": True, "message": f"Thank you! Your feedback on {ev.title_en} reached the organising team."}


@router.get("/admin/expo-feedback/expos")
async def expos(db: AsyncSession = Depends(get_apex_db), _: Account = Depends(require_privilege("event_feedback_view"))):
    rows = (await db.execute(text(
        "SELECT e.event_id, e.slug, e.title_en, e.starts_at, e.ends_at, "
        "  count(f.feedback_id) AS total, count(f.feedback_id) FILTER (WHERE f.status = 'new') AS new, "
        "  round(avg(f.rating)::numeric, 1) AS rating, "
        "  (e.starts_at <= now() + interval '60 days' AND coalesce(e.ends_at, e.starts_at) >= now() - interval '30 days') AS open "
        "FROM events e LEFT JOIN expo_feedback f ON f.event_id = e.event_id AND f.status <> 'spam' "
        "WHERE e.status = 'published' "
        "GROUP BY e.event_id HAVING count(f.feedback_id) > 0 "
        "   OR (e.starts_at <= now() + interval '60 days' AND coalesce(e.ends_at, e.starts_at) >= now() - interval '30 days') "
        "ORDER BY open DESC, e.starts_at DESC LIMIT 40"))).mappings().all()
    return [{**dict(r), "starts_at": r["starts_at"].isoformat(), "ends_at": r["ends_at"].isoformat() if r["ends_at"] else None,
             "rating": float(r["rating"]) if r["rating"] is not None else None} for r in rows]


@router.get("/admin/expo-feedback")
async def list_feedback(event_id: int, status: str | None = Query(None, pattern="^(new|read|done|spam)$"),
                        kind: str | None = Query(None, pattern="^(idea|praise|problem|question|exhibitor)$"),
                        page: int = Query(1, ge=1), size: int = Query(20, ge=1, le=100),
                        db: AsyncSession = Depends(get_apex_db), _: Account = Depends(require_privilege("event_feedback_view"))):
    where = ["event_id = :e"] + (["status = :s"] if status else ["status <> 'spam'"]) + (["kind = :k"] if kind else [])
    params = {"e": event_id, "s": status, "k": kind, "lim": size, "off": (page - 1) * size}
    w = " AND ".join(where)
    total = (await db.execute(text(f"SELECT count(*) FROM expo_feedback WHERE {w}"), params)).scalar_one()  # noqa: S608
    rows = (await db.execute(text(
        f"SELECT feedback_id, kind, rating, message, name, email, phone, organization, role, status, staff_note, created_at "  # noqa: S608
        f"FROM expo_feedback WHERE {w} ORDER BY created_at DESC LIMIT :lim OFFSET :off"), params)).mappings().all()
    return {"total": total, "page": page, "size": size,
            "items": [{**dict(r), "created_at": r["created_at"].isoformat()} for r in rows]}


class FeedbackPatch(BaseModel):
    status: str | None = Field(default=None, pattern="^(new|read|done|spam)$")
    staff_note: str | None = Field(default=None, max_length=2000)


@router.patch("/admin/expo-feedback/{fid}")
async def update_feedback(fid: int, body: FeedbackPatch, db: AsyncSession = Depends(get_apex_db),
                          _: Account = Depends(require_privilege("event_feedback_view"))):
    sets, params = ["updated_at = now()"], {"id": fid}
    if body.status:
        sets.append("status = :s"); params["s"] = body.status  # noqa: E702
    if body.staff_note is not None:
        sets.append("staff_note = :n"); params["n"] = body.staff_note.strip() or None  # noqa: E702
    r = await db.execute(text(f"UPDATE expo_feedback SET {', '.join(sets)} WHERE feedback_id = :id RETURNING feedback_id"), params)  # noqa: S608
    if r.first() is None:
        raise HTTPException(404, "Feedback not found")
    await db.commit()
    return {"ok": True}
