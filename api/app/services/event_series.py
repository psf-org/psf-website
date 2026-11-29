"""Recurring events (table event_series, migration apex/048): RITF Expo, provincial expos, NBF, GBF …

Each series has a public page /events/series/<key> with the edition happening now or coming next, and the archive.
When no next edition is in the database yet, the page shows the month it usually happens ("dates to be confirmed").
"""
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Event, EventSeries
from app.services.events import list_public_events

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]


def series_dict(s: EventSeries, events: int = 0) -> dict:
    return {"series_key": s.series_key, "name": s.name, "short_name": s.short_name, "kind": s.kind,
            "description_en": s.description_en, "usual_months": s.usual_months, "usual_venue": s.usual_venue,
            "usual_weeks": s.usual_weeks, "display_order": s.display_order, "is_active": s.is_active, "events": events}


def next_estimate(last_start: datetime | None, now: datetime | None = None) -> dict | None:
    """Same month as the last edition, in the first year that is not over yet."""
    if last_start is None:
        return None
    now = now or datetime.now(timezone.utc)
    year = last_start.year + 1
    while (year, last_start.month) < (now.year, now.month):
        year += 1
    return {"year": year, "month": last_start.month, "label": f"{MONTHS[last_start.month - 1]} {year}"}


async def counts_by_series(db: AsyncSession, public_only: bool) -> dict[str, int]:
    q = select(func.lower(Event.series), func.count()).where(Event.series.is_not(None))
    if public_only:
        q = q.where(Event.status == "published", Event.is_publicly_visible == True)  # noqa: E712
    return {k: n for k, n in (await db.execute(q.group_by(func.lower(Event.series)))).all()}


async def list_series(db: AsyncSession, *, public_only: bool, kind: str | None = None) -> list[dict]:
    q = select(EventSeries).order_by(EventSeries.display_order, EventSeries.name)
    if public_only:
        q = q.where(EventSeries.is_active == True)  # noqa: E712
    if kind:
        q = q.where(EventSeries.kind == kind)
    counts = await counts_by_series(db, public_only)
    return [series_dict(s, counts.get(s.series_key, 0)) for s in (await db.execute(q)).scalars().all()]


async def get_series(db: AsyncSession, key: str) -> EventSeries:
    s = (await db.execute(select(EventSeries).where(EventSeries.series_key == key.lower()))).scalar_one_or_none()
    if s is None:
        raise HTTPException(status_code=404, detail="Unknown event series")
    return s


async def public_series_page(db: AsyncSession, key: str, *, page: int = 1, size: int = 6) -> dict:
    s = await get_series(db, key)
    if not s.is_active:
        raise HTTPException(status_code=404, detail="Unknown event series")
    upcoming = await list_public_events(db, status="upcoming", series=s.series_key, limit=10)
    past, total = await list_public_events(db, status="past", series=s.series_key, limit=size,
                                           offset=(page - 1) * size, with_total=True)
    last = past[0] if past and page == 1 else None
    if last is None and not upcoming:
        first_past = await list_public_events(db, status="past", series=s.series_key, limit=1)
        last = first_past[0] if first_past else None
    return {
        "series": series_dict(s),
        "upcoming": upcoming,
        "past": past,
        "past_total": total,
        "page": page,
        "pages": (total + size - 1) // size if total else 0,
        "next_estimate": None if upcoming else next_estimate(last.starts_at if last else None),
    }


async def save_series(db: AsyncSession, data: dict, key: str | None = None) -> EventSeries:
    if key is None:
        if (await db.execute(select(EventSeries).where(EventSeries.series_key == data["series_key"]))).scalar_one_or_none():
            raise HTTPException(status_code=409, detail=f"A series '{data['series_key']}' already exists")
        s = EventSeries(**data)
        db.add(s)
    else:
        s = await get_series(db, key)
        for k, v in data.items():
            if k != "series_key":
                setattr(s, k, v)
    await db.commit()
    await db.refresh(s)
    return s
