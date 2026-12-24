import re
from datetime import date, datetime, timedelta, timezone
from fastapi import HTTPException
from pydantic import Field
from sqlalchemy import select, func, and_, or_
from app.models.event import survey_config
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Event
from app.services.audit import write_audit


_STATUS_TRANSITIONS = {
    "draft": {"published"},
    "published": {"archived"},
    "archived": set(),
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ==========================================================
# Admin — used by /content/events router
# ==========================================================


async def list_events(
    db: AsyncSession,
    *,
    status_filter: str | None = None,
    timeframe: str | None = None,  # "upcoming" | "past" | None
    q: str | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[Event], int]:
    filters = []
    if status_filter:
        filters.append(Event.status == status_filter)
    if timeframe == "upcoming":                # not over yet (running events included)
        filters.append(event_end_sql() >= _now())
    elif timeframe == "past":
        filters.append(event_end_sql() < _now())
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(Event.title_en).like(like),
                func.lower(Event.slug).like(like),
                func.lower(func.coalesce(Event.location_name, "")).like(like),
            )
        )

    stmt = select(Event)
    if filters:
        stmt = stmt.where(and_(*filters))

    count_stmt = select(func.count(Event.event_id))
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    order = Event.starts_at.desc() if timeframe == "past" else Event.starts_at.asc()
    rows = (
        (await db.execute(stmt.order_by(order).offset((page - 1) * size).limit(size)))
        .scalars()
        .all()
    )
    return list(rows), int(total or 0)


async def get_event(db: AsyncSession, event_id: int) -> Event:
    e = (
        await db.execute(select(Event).where(Event.event_id == event_id))
    ).scalar_one_or_none()
    if e is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return e


async def create_event(
    db: AsyncSession,
    *,
    payload,
    author_user_id: int,
    author_name_cached: str | None,
    ip: str | None,
    user_agent: str | None,
) -> Event:
    existing = (
        await db.execute(select(Event).where(Event.slug == payload.slug))
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=409, detail=f"Slug '{payload.slug}' already exists"
        )
    if payload.starts_at and getattr(payload, "ends_at", None) and _aware(payload.ends_at) < _aware(payload.starts_at):
        raise HTTPException(status_code=422, detail=_order_msg(payload.starts_at, payload.ends_at))

    e = Event(
        **payload.model_dump(),
        status="draft",
        author_user_id=author_user_id,
        author_name_cached=author_name_cached,
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(e)
    await db.commit()
    await db.refresh(e)

    await write_audit(
        user_id=author_user_id,
        action_type="event_created",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state={},
        after_state={"slug": e.slug, "title_en": e.title_en},
        ip_address=ip,
        user_agent=user_agent,
    )
    return e


async def update_event(
    db: AsyncSession,
    *,
    event_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Event:
    e = await get_event(db, event_id)
    before = {
        "title_en": e.title_en,
        "status": e.status,
        "starts_at": e.starts_at.isoformat() if e.starts_at else None,
    }

    updates = payload.model_dump(exclude_unset=True)
    # GUIDE-029: the address (slug) can change until the event is first published, then it stays (shared links)
    new_slug = updates.pop("slug", None)
    if new_slug and new_slug != e.slug:
        if e.published_at is not None:
            raise HTTPException(status_code=409, detail="The address cannot change after the event was published "
                                "(links already shared would break). Ask IT if it must change.")
        if (await db.execute(select(Event.event_id).where(Event.slug == new_slug, Event.event_id != e.event_id))).first():
            raise HTTPException(status_code=409, detail=f"Another event already uses the address '{new_slug}'.")
        e.slug = new_slug
    reg = updates.pop("registration", None)
    meta = dict(e.extra_metadata or {})
    if reg is not None:
        mode = reg.get("mode") if reg.get("mode") in ("none", "external", "self") else "none"
        fields = [str(f).strip()[:60] for f in (reg.get("fields") or []) if str(f).strip()][:3]
        meta["registration"] = {"mode": mode, "fields": fields, "open": reg.get("open", True) is not False}
        updates["registration_required"] = mode != "none"
    ff = updates.pop("feedback_form", None)
    if ff is not None:                         # GUIDE-031-Fix2: exhibition survey settings, cleaned
        c = survey_config({"feedback_form": ff})
        meta["feedback_form"] = {"business": c["business"], "membership": c["membership"], "sms_thanks": c["sms_thanks"],
                                 "extra": [{"q": q["q"], "q_fr": q["q_fr"], "type": q["type"]} for q in c["extra"]]}
    prog = updates.pop("programme", None)
    if prog is not None:                       # GUIDE-031: day-by-day programme / line-up
        kinds = ("opening", "artist", "activity", "closing", "other")
        clean = []
        for i in prog[:80]:
            if not isinstance(i, dict):
                continue
            d, t = str(i.get("date") or "")[:10], str(i.get("time") or "")[:5]
            title = str(i.get("title") or "").strip()[:120]
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d) or not title:
                continue
            try:                                   # a real calendar day (2026-02-31 is refused)
                date.fromisoformat(d)
            except ValueError:
                continue
            img = str(i.get("image") or "").strip()[:300]
            link = str(i.get("link") or "").strip()[:300]
            item = {"date": d, "time": t if re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", t) else "",
                    "kind": i.get("kind") if i.get("kind") in kinds else "other", "title": title,
                    "description": str(i.get("description") or "").strip()[:400]}
            if img and re.fullmatch(r"[A-Za-z0-9_./-]+", img) and ".." not in img:   # an uploaded photo (media path)
                item["image"] = img
            if re.fullmatch(r"https://[^\s<>\"']+", link):                      # the act's page or social account
                item["link"] = link
            clean.append(item)
        meta["programme"] = clean
        meta["programme_updated_at"] = datetime.now(timezone.utc).isoformat()
    # GUIDE-029: new dates typed in = the dates are known. "To be confirmed" goes off by itself, unless the editor
    # ticked it again in the same save.
    def _moved(k):
        old_v, new_v = getattr(e, k, None), updates.get(k)
        if k not in updates or new_v is None:
            return False
        try:
            return old_v is None or abs((new_v - old_v).total_seconds()) >= 60
        except TypeError:                      # naive vs aware: compare the wall-clock values
            return new_v.replace(tzinfo=None) != old_v.replace(tzinfo=None)
    if (_moved("starts_at") or _moved("ends_at")) and e.date_tbc and updates.get("date_tbc", e.date_tbc) == e.date_tbc:
        updates["date_tbc"] = False
    if meta.get("placeholder") and (_moved("starts_at") or _moved("ends_at") or any(
            k in updates and updates[k] != getattr(e, k, None) for k in ("location_name", "description_en"))):
        meta.pop("placeholder", None)
        if "description_en" not in updates and (e.description_en or "").startswith("Dates and venue are being confirmed"):
            e.description_en = None
    new_s, new_e = updates.get("starts_at", e.starts_at), updates.get("ends_at", e.ends_at)
    if new_s and new_e and _aware(new_e) < _aware(new_s):   # GUIDE-031-Fix2: a typo in the year made expos "over"
        raise HTTPException(status_code=422, detail=_order_msg(new_s, new_e))
    e.extra_metadata = meta
    for k, v in updates.items():
        setattr(e, k, v)
    e.updated_at = _now()

    await db.commit()
    await db.refresh(e)

    await write_audit(
        user_id=actor_id,
        action_type="event_updated",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state=before,
        after_state={"title_en": e.title_en, "status": e.status},
        ip_address=ip,
        user_agent=user_agent,
    )
    return e


async def set_cover_image(
    db: AsyncSession,
    *,
    event_id: int,
    cover_path: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Event:
    e = await get_event(db, event_id)
    before = {"cover_image_path": e.cover_image_path}
    if e.cover_image_path and e.cover_image_path != cover_path:
        from app.services.files import retire_upload
        retire_upload(e.cover_image_path)   # GUIDE-029: old cover → uploads/_deleted (purged after 150 days)
    e.cover_image_path = cover_path
    e.updated_at = _now()
    await db.commit()
    await db.refresh(e)

    await write_audit(
        user_id=actor_id,
        action_type="event_cover_updated",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state=before,
        after_state={"cover_image_path": cover_path},
        ip_address=ip,
        user_agent=user_agent,
    )
    return e


async def change_status(
    db: AsyncSession,
    *,
    event_id: int,
    target: str,
    actor_id: int,
    actor_has_publish: bool,
    actor_has_delete: bool,
    ip: str | None,
    user_agent: str | None,
) -> Event:
    e = await get_event(db, event_id)
    allowed = _STATUS_TRANSITIONS.get(e.status, set())
    if target not in allowed:
        raise HTTPException(
            status_code=400, detail=f"Cannot transition from '{e.status}' to '{target}'"
        )
    if target == "published" and not actor_has_publish:
        raise HTTPException(
            status_code=403, detail="You lack the 'post_publish' privilege"
        )
    if target == "archived" and not actor_has_delete:
        raise HTTPException(
            status_code=403, detail="You lack the 'post_delete' privilege"
        )

    before = {"status": e.status}
    e.status = target
    e.updated_at = _now()
    if target == "published" and e.published_at is None:
        e.published_at = _now()

    await db.commit()
    await db.refresh(e)

    await write_audit(
        user_id=actor_id,
        action_type=f"event_status_{target}",
        entity_type="event",
        entity_id=str(e.event_id),
        before_state=before,
        after_state={"status": target},
        ip_address=ip,
        user_agent=user_agent,
    )
    return e


async def delete_event(
    db: AsyncSession,
    *,
    event_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    e = await get_event(db, event_id)
    if e.status != "archived":
        raise HTTPException(
            status_code=400,
            detail="Only archived events can be deleted. Use Archive first.",
        )
    snapshot = {"event_id": e.event_id, "slug": e.slug, "title_en": e.title_en}
    await db.delete(e)
    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="event_deleted",
        entity_type="event",
        entity_id=str(event_id),
        before_state=snapshot,
        after_state={},
        ip_address=ip,
        user_agent=user_agent,
    )


# ==========================================================
# Public — used by /public/events router (new)
# ==========================================================


EXHIBITION_TYPES = ("exhibition", "ritf_expo")
FORUM_TYPES = ("forum", "gbf")


def _public_filter(q, *, event_type=None, series=None, kind=None, featured_only=False):
    from app.models import EventSeries
    q = q.where(Event.is_publicly_visible == True, Event.status == "published")  # noqa: E712
    if event_type:
        q = q.where(func.lower(Event.event_type) == event_type.lower())
    if series:
        q = q.where(func.lower(Event.series) == series.lower())
    if kind in ("exhibition", "forum"):
        types = EXHIBITION_TYPES if kind == "exhibition" else FORUM_TYPES
        in_series = select(EventSeries.series_key).where(EventSeries.kind == kind)
        q = q.where(or_(Event.event_type.in_(types), func.lower(Event.series).in_(in_series)))
    if featured_only:
        q = q.where(Event.is_featured == True)  # noqa: E712
    return q


def _order_msg(start, end) -> str:
    """GUIDE-031-Fix3: say exactly what is wrong, and the likely fix (the year of the end date)."""
    from zoneinfo import ZoneInfo
    k = ZoneInfo("Africa/Kigali")
    s, e = _aware(start).astimezone(k), _aware(end).astimezone(k)
    msg = f"Ends ({e:%-d %b %Y}) is before Starts ({s:%-d %b %Y})."
    for y in (s.year, s.year + 1):
        try:
            fixed = e.replace(year=y)
        except ValueError:
            continue
        if fixed >= s:
            return msg + f" Did you mean {fixed:%-d %b %Y}? Change the year of Ends to {y}, then save."
    return msg + " Fix the Ends date, then save."


def _aware(d):
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def event_end_sql():
    """When an event is over, the same rule everywhere (SQL function psf_event_end, apex/058; Event.effective_end):
    the end of its last day in Kigali (end date, or start date when there is none), or the end of the last day of its
    programme if that is later."""
    return func.psf_event_end(Event.starts_at, Event.ends_at, Event.extra_metadata)


def _timeframe(q, status: str, now):
    end = event_end_sql()  # GUIDE-031-Fix2: on until the end of its last day (or of its programme), Kigali time
    if status == "upcoming":          # not finished yet (includes what is happening now)
        return q.where(end >= now).order_by(Event.starts_at.asc())
    if status == "ongoing":           # started and not finished
        return q.where(Event.starts_at <= now, end >= now).order_by(Event.starts_at.asc())
    if status == "future":            # not started yet
        return q.where(Event.starts_at > now).order_by(Event.starts_at.asc())
    if status == "past":
        return q.where(end < now).order_by(Event.starts_at.desc())
    if status == "featured":
        return q.where(Event.is_featured == True).order_by(Event.starts_at.desc())  # noqa: E712
    return q.order_by(Event.starts_at.desc())


async def list_public_events(
    db: AsyncSession,
    *,
    status: str = "all",  # all | upcoming | ongoing | future | past | featured
    event_type: str | None = None,
    series: str | None = None,
    kind: str | None = None,  # exhibition | forum
    featured_only: bool = False,
    limit: int = 50,
    offset: int = 0,
    with_total: bool = False,
):
    base = _public_filter(select(Event), event_type=event_type, series=series, kind=kind, featured_only=featured_only)
    q = _timeframe(base, status, _now())
    rows = (await db.execute(q.offset(offset).limit(limit))).scalars().all()
    if not with_total:
        return rows
    total = (await db.execute(select(func.count()).select_from(_timeframe(base, status, _now()).order_by(None).subquery()))).scalar_one()
    return rows, total


async def get_public_event_by_slug(db: AsyncSession, slug: str) -> Event:
    e = (
        await db.execute(
            select(Event).where(
                Event.slug == slug,
                Event.is_publicly_visible == True,  # noqa: E712
                Event.status == "published",
            )
        )
    ).scalar_one_or_none()
    if e is None:
        raise HTTPException(status_code=404, detail="Event not found")
    return e
