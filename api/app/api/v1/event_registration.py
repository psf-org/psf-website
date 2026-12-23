"""GUIDE-029: registration for events (GBF, NBF, forums, workshops…).

The event's registration mode is set in Dashboard → Events → (event) → Registration:
  none      no registration button
  external  the button opens registration_url (Google Form, partner site…)
  self      PSF's own short form: name, phone, company (+ e-mail, address optional, up to 3 extra fields)

Public:
  GET  /public/events/{slug}/registration   the form (mode, extra fields, open or closed, deadline)
  POST /public/events/{slug}/register       one registration per phone number per event; 10 per address per hour
Staff (post_edit):
  GET  /content/events/{id}/registrations[.csv]   the list (newest first) or a CSV for Excel
  PATCH /content/events/{id}/registrations/{rid}   status registered / attended / cancelled
"""
from __future__ import annotations

import csv
import hashlib
import io
import json
import re
import time
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, require_privilege
from app.core.config import settings
from app.db.apex_session import get_apex_db
from app.models import Account, Event

router = APIRouter(tags=["events"])
_HITS: dict[str, list[float]] = {}
PHONE = re.compile(r"^\+?[0-9 ]{9,18}$")


async def _event(db: AsyncSession, slug: str) -> Event:
    e = (await db.execute(select(Event).where(Event.slug == slug, Event.status == "published",
                                              Event.is_publicly_visible == True))).scalar_one_or_none()  # noqa: E712
    if e is None:
        raise HTTPException(404, "Event not found")
    return e


def _state(e: Event) -> dict:
    reg = e.registration
    now = datetime.now(timezone.utc)
    ended = e.effective_end < now               # GUIDE-031-Fix2: a running expo is not "ended"
    past_deadline = bool(e.registration_deadline and e.registration_deadline < now)
    is_open = reg["mode"] == "self" and reg["open"] and not ended and not past_deadline
    reason = None if is_open else ("This event has ended." if ended else "Registration is closed." if reg["mode"] == "self" else None)
    return {"mode": reg["mode"], "fields": reg["fields"], "open": is_open, "closed_reason": reason,
            "external_url": e.registration_url if reg["mode"] == "external" else None,
            "deadline": e.registration_deadline.isoformat() if e.registration_deadline else None,
            "capacity": e.attendee_capacity, "title_en": e.title_en, "slug": e.slug,
            "starts_at": e.starts_at.isoformat(), "location_name": e.location_name}


@router.get("/public/events/{slug}/registration")
async def registration_form(slug: str, db: AsyncSession = Depends(get_apex_db)):
    return _state(await _event(db, slug))


class RegisterIn(BaseModel):
    full_name: str = Field(min_length=3, max_length=150)
    phone: str = Field(min_length=9, max_length=40)
    email: EmailStr | None = None
    company: str = Field(min_length=2, max_length=200)
    address: str | None = Field(default=None, max_length=250)
    extra: dict[str, str] = Field(default_factory=dict)
    website: str | None = Field(default=None, max_length=200)   # honeypot


@router.post("/public/events/{slug}/register", status_code=201)
async def register(slug: str, body: RegisterIn, request: Request, db: AsyncSession = Depends(get_apex_db)):
    if body.website:
        return {"ok": True, "message": "Thank you, you are registered."}
    ip = get_client_ip(request) or "unknown"
    now = time.monotonic()
    recent = [t for t in _HITS.get(ip, []) if now - t < 3600]
    if len(recent) >= 10:
        raise HTTPException(429, "Several registrations came from this connection; please try again later.")
    e = await _event(db, slug)
    st = _state(e)
    if not st["open"]:
        raise HTTPException(409, st["closed_reason"] or "Registration is not open for this event.")
    phone = re.sub(r"[ ]", "", body.phone.strip())
    if not PHONE.match(phone):
        raise HTTPException(400, "Please give a valid phone number.")
    if e.attendee_capacity:
        n = (await db.execute(text("SELECT count(*) FROM event_registrations WHERE event_id = :e AND status <> 'cancelled'"),
                              {"e": e.event_id})).scalar_one()
        if n >= e.attendee_capacity:
            raise HTTPException(409, "This event is full. Thank you for your interest.")
    extra = {k[:60]: (v or "").strip()[:300] for k, v in body.extra.items() if k in st["fields"] and (v or "").strip()}
    res = await db.execute(text(
        "INSERT INTO event_registrations (event_id, full_name, phone, email, company, address, extra, ip_hash) "
        "VALUES (:e, :n, :p, :em, :c, :a, CAST(:x AS jsonb), :ip) ON CONFLICT (event_id, phone) DO NOTHING RETURNING registration_id"),
        {"e": e.event_id, "n": body.full_name.strip(), "p": phone, "em": str(body.email) if body.email else None,
         "c": body.company.strip(), "a": (body.address or "").strip() or None,
         "x": json.dumps(extra), "ip": hashlib.sha256(f"{settings.SECRET_KEY}:{ip}".encode()).hexdigest()[:32]})
    await db.commit()
    _HITS[ip] = recent + [now]
    if res.first() is None:
        return {"ok": True, "message": f"This phone number is already registered for {e.title_en}. See you there!"}
    return {"ok": True, "message": f"Thank you, {body.full_name.split()[0]}! You are registered for {e.title_en}."}


async def _rows(db: AsyncSession, event_id: int):
    return (await db.execute(text(
        "SELECT registration_id, full_name, phone, email, company, address, extra, status, created_at "
        "FROM event_registrations WHERE event_id = :e ORDER BY created_at DESC"), {"e": event_id})).mappings().all()


@router.get("/content/events/{event_id}/registrations")
async def list_registrations(event_id: int, db: AsyncSession = Depends(get_apex_db),
                             _: Account = Depends(require_privilege("post_edit"))):
    rows = await _rows(db, event_id)
    return {"items": [dict(r) for r in rows], "total": len(rows),
            "attended": sum(1 for r in rows if r["status"] == "attended")}


@router.get("/content/events/{event_id}/registrations.csv")
async def export_registrations(event_id: int, db: AsyncSession = Depends(get_apex_db),
                               _: Account = Depends(require_privilege("post_edit"))):
    rows = await _rows(db, event_id)
    keys = sorted({k for r in rows for k in (r["extra"] or {})})
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(["Registered at", "Name", "Phone", "E-mail", "Company", "Address", *keys, "Status"])
    for r in rows:
        w.writerow([r["created_at"].strftime("%Y-%m-%d %H:%M"), r["full_name"], r["phone"], r["email"] or "",
                    r["company"], r["address"] or "", *[(r["extra"] or {}).get(k, "") for k in keys], r["status"]])
    return StreamingResponse(iter(["﻿" + buf.getvalue()]), media_type="text/csv",
                             headers={"Content-Disposition": f'attachment; filename="event-{event_id}-registrations.csv"'})


class RegStatus(BaseModel):
    status: str = Field(pattern="^(registered|attended|cancelled)$")


@router.patch("/content/events/{event_id}/registrations/{rid}")
async def set_registration_status(event_id: int, rid: int, body: RegStatus, db: AsyncSession = Depends(get_apex_db),
                                  _: Account = Depends(require_privilege("post_edit"))):
    r = await db.execute(text("UPDATE event_registrations SET status = :s WHERE registration_id = :r AND event_id = :e"),
                         {"s": body.status, "r": rid, "e": event_id})
    await db.commit()
    if r.rowcount == 0:
        raise HTTPException(404, "Registration not found")
    return {"ok": True}
