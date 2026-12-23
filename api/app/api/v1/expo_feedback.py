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
import json
import time

from typing import Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Request
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, require_privilege
from app.core.config import settings
from app.db.apex_session import get_apex_db
from app.models import Account
from app.models.event import survey_config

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
    # GUIDE-031-Fix2: the exhibition survey (all optional; ignored for other events)
    improve: str | None = Field(default=None, max_length=2000)
    biz_return: str | None = Field(default=None, pattern="^(yes|partly|not_yet)$")
    biz_gaps: list[Literal["more_visitors", "stand_location", "promotion", "buyer_meetings", "logistics", "other"]] = Field(default_factory=list, max_length=6)
    biz_gains: list[Literal["customers", "contacts", "partners", "visibility", "learning"]] = Field(default_factory=list, max_length=5)
    psf_member: str | None = Field(default=None, pattern="^(yes|no|unsure)$")
    member_category: str | None = Field(default=None, pattern="^(ordinary|indashyikirwa|golden_circle|association|not_sure)$")
    join_interest: bool | None = None
    psf_knowledge: str | None = Field(default=None, max_length=1000)
    extra: dict[str, str] = Field(default_factory=dict, max_length=3)
    lang: str = Field(default="en", pattern="^(en|fr|rw)$")



def _clean(v):
    v = (v or "").strip()
    return v or None


@router.post("/public/expo-feedback/{slug}", status_code=201)
async def give_feedback(slug: str, body: FeedbackIn, request: Request, tasks: BackgroundTasks,
                        db: AsyncSession = Depends(get_apex_db)):
    if body.website:
        return {"ok": True, "message": "Thank you for your feedback."}
    ip = get_client_ip(request) or "unknown"
    now = time.monotonic()
    recent = [t for t in _HITS.get(ip, []) if now - t < 3600]
    if len(recent) >= 5:
        raise HTTPException(429, "Thank you! You have sent several messages already; please try again later.")
    ev = (await db.execute(text(
        "SELECT event_id, title_en, event_type, metadata FROM events WHERE slug = :s AND status = 'published' AND is_publicly_visible "
        "AND starts_at <= now() + interval '60 days' "
        "AND psf_event_end(starts_at, ends_at, metadata) >= now() - interval '30 days'"), {"s": slug})).first()
    if ev is None:
        raise HTTPException(404, "Feedback is open from 60 days before an event until 30 days after it.")
    expo = ev.event_type in EXPO_TYPES
    cfg = survey_config(ev.metadata) if expo else {"business": False, "membership": False, "extra": []}
    biz = expo and cfg["business"] and body.role == "exhibitor"          # business questions: exhibitors only
    mem = expo and cfg["membership"]
    member = body.psf_member if mem else None
    allowed = {q["id"]: q for q in cfg["extra"]}
    extra = {}
    for k, v in (body.extra or {}).items():
        q = allowed.get(k)
        v = (v or "").strip()
        if q and v:
            extra[k] = ("yes" if v == "yes" else "no") if q["type"] == "yesno" else v[:500]
    salt = settings.SECRET_KEY
    row = (await db.execute(text(
        "INSERT INTO expo_feedback (event_id, kind, rating, message, name, email, phone, organization, role, ip_hash, "
        "  improve, biz_return, biz_gaps, biz_gains, psf_member, member_category, join_interest, psf_knowledge, extra_answers, lang) "
        "VALUES (:e, :k, :r, :m, :n, :em, :p, :o, :ro, :ip, :imp, :br, :bg, :bn, :pm, :mc, :ji, :pk, CAST(:x AS jsonb), :lg) "
        "RETURNING feedback_id"),
        {"e": ev.event_id, "k": body.kind, "r": body.rating, "m": body.message.strip(), "n": _clean(body.name),
         "em": _clean(str(body.email) if body.email else None), "p": _clean(body.phone), "o": _clean(body.organization),
         "ro": body.role, "ip": hashlib.sha256(f"{salt}:{ip}".encode()).hexdigest()[:32],
         "imp": _clean(body.improve) if expo else None,
         "br": body.biz_return if biz else None,
         "bg": list(dict.fromkeys(body.biz_gaps)) if biz and body.biz_return in ("partly", "not_yet") else [],
         "bn": list(dict.fromkeys(body.biz_gains)) if biz else [],
         "pm": member, "mc": body.member_category if member == "yes" else None,
         "ji": body.join_interest if member in ("no", "unsure") else None,
         "pk": _clean(body.psf_knowledge) if mem else None,
         "x": json.dumps(extra), "lg": body.lang})).first()
    await db.commit()
    _HITS[ip] = recent + [now]
    if expo and cfg.get("sms_thanks") and body.phone:
        tasks.add_task(_thank_by_sms, row.feedback_id, ev.event_id, body.phone, ev.title_en, body.lang)
    fr = body.lang == "fr"
    return {"ok": True, "message": (f"Merci ! Votre avis sur {ev.title_en} est bien parvenu à l'équipe d'organisation." if fr
                                    else f"Thank you! Your feedback on {ev.title_en} reached the organising team.")}


async def _thank_by_sms(fid: int, event_id: int, phone: str, title: str, lang: str) -> None:
    """One thank-you SMS per phone per event, Rwandan numbers only, at most 300 per event. Never retried."""
    from app.db.apex_session import ApexSessionLocal
    from app.modules.notify.sms import send_sms
    from app.services.sms_campaigns import normalize_phone
    num = normalize_phone(phone)
    if not num or not num.startswith("2507"):
        return
    async with ApexSessionLocal() as db:
        dup = (await db.execute(text(
            "SELECT count(*) FILTER (WHERE regexp_replace(phone, '[^0-9]', '', 'g') LIKE '%' || right(:n, 9)) AS same, count(*) AS all_ "
            "FROM expo_feedback WHERE event_id = :e AND sms_thanked_at IS NOT NULL"), {"e": event_id, "n": num})).first()
        if dup.same or dup.all_ >= 300:
            return
        await db.execute(text("UPDATE expo_feedback SET sms_thanked_at = now() WHERE feedback_id = :f"), {"f": fid})
        await db.commit()       # marked first: a crash can never lead to a second SMS
    msg = (f"PSF: Merci pour votre avis sur {title}. Notre equipe le lit attentivement." if lang == "fr"
           else f"PSF: Murakoze! Thank you for your feedback on {title}. Our team reads every message.")
    try:
        await send_sms(num, msg[:300])
    except Exception:  # noqa: BLE001 - a thank-you must never break anything
        pass


@router.get("/admin/expo-feedback/expos")
async def expos(db: AsyncSession = Depends(get_apex_db), _: Account = Depends(require_privilege("event_feedback_view"))):
    rows = (await db.execute(text(
        "SELECT e.event_id, e.slug, e.title_en, e.starts_at, e.ends_at, e.location_name, e.event_type, "
        "  count(f.feedback_id) AS total, count(f.feedback_id) FILTER (WHERE f.status = 'new') AS new, "
        "  round(avg(f.rating)::numeric, 1) AS rating, "
        "  (e.starts_at <= now() + interval '60 days' AND psf_event_end(e.starts_at, e.ends_at, e.metadata) >= now() - interval '30 days') AS open "
        "FROM events e LEFT JOIN expo_feedback f ON f.event_id = e.event_id AND f.status <> 'spam' "
        "WHERE e.status = 'published' "
        "GROUP BY e.event_id HAVING count(f.feedback_id) > 0 "
        "   OR (e.starts_at <= now() + interval '60 days' AND psf_event_end(e.starts_at, e.ends_at, e.metadata) >= now() - interval '30 days') "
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
        f"SELECT feedback_id, kind, rating, message, name, email, phone, organization, role, status, staff_note, created_at, "  # noqa: S608
        f"  improve, biz_return, biz_gaps, biz_gains, psf_member, member_category, join_interest, psf_knowledge, extra_answers, lang, sms_thanked_at "
        f"FROM expo_feedback WHERE {w} ORDER BY created_at DESC LIMIT :lim OFFSET :off"), params)).mappings().all()
    return {"total": total, "page": page, "size": size,
            "items": [{**dict(r), "created_at": r["created_at"].isoformat(),
                       "sms_thanked_at": r["sms_thanked_at"].isoformat() if r["sms_thanked_at"] else None} for r in rows]}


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
