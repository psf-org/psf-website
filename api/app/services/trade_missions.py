from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import TradeMission, TradeMissionRegistration


def _now():
    return datetime.now(timezone.utc)


async def get_mission(db: AsyncSession, mission_id: int) -> TradeMission:
    m = (
        await db.execute(
            select(TradeMission).where(TradeMission.mission_id == mission_id)
        )
    ).scalar_one_or_none()
    if m is None:
        raise HTTPException(status_code=404, detail="Trade mission not found")
    return m


async def get_mission_by_slug(db: AsyncSession, slug: str) -> TradeMission:
    m = (
        await db.execute(select(TradeMission).where(TradeMission.slug == slug))
    ).scalar_one_or_none()
    if m is None:
        raise HTTPException(status_code=404, detail="Trade mission not found")
    return m


async def list_admin(db: AsyncSession) -> list[TradeMission]:
    return (
        (
            await db.execute(
                select(TradeMission).order_by(TradeMission.departure_date.desc())
            )
        )
        .scalars()
        .all()
    )


async def list_public(
    db: AsyncSession, *, status: str | None = None
) -> list[TradeMission]:
    q = select(TradeMission).where(
        TradeMission.is_publicly_visible == True,
        TradeMission.status.in_(["open", "closed", "completed"]),
    )
    if status:
        q = q.where(TradeMission.status == status)
    q = q.order_by(TradeMission.departure_date.desc())
    return (await db.execute(q)).scalars().all()


async def create(db: AsyncSession, payload, *, actor_id: int) -> TradeMission:
    m = TradeMission(
        mission_code=payload.mission_code,
        slug=payload.slug,
        **payload.model_dump(exclude={"mission_code", "slug"}),
        created_by_user_id=actor_id,
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(m)
    await db.commit()
    await db.refresh(m)
    return m


async def update(db: AsyncSession, mission_id: int, payload) -> TradeMission:
    m = await get_mission(db, mission_id)
    updates = payload.model_dump(exclude_unset=True)
    for k, v in updates.items():
        setattr(m, k, v)
    m.updated_at = _now()
    await db.commit()
    await db.refresh(m)
    return m


async def delete(db: AsyncSession, mission_id: int) -> None:
    m = await get_mission(db, mission_id)
    await db.delete(m)
    await db.commit()


async def register_interest(
    db: AsyncSession,
    *,
    slug: str,
    payload,
    ip_address: str | None,
    user_agent: str | None,
) -> dict:
    m = await get_mission_by_slug(db, slug)
    if m.status not in ("open", "closed"):
        raise HTTPException(
            status_code=400, detail="Mission not accepting registrations"
        )
    if not m.is_publicly_visible:
        raise HTTPException(status_code=404, detail="Trade mission not found")

    # Capacity check (soft — overflow goes to waitlist)
    is_waitlist = False
    if m.max_participants and m.current_participants >= m.max_participants:
        is_waitlist = True

    r = TradeMissionRegistration(
        mission_id=m.mission_id,
        **payload.model_dump(),
        status="waitlisted" if is_waitlist else "interested",
        source="website",
        ip_address=ip_address,
        user_agent=user_agent,
        created_at=_now(),
        updated_at=_now(),
    )
    db.add(r)
    if not is_waitlist:
        m.current_participants += 1
        m.updated_at = _now()
    await db.commit()
    await db.refresh(r)

    msg = (
        "You're on the waitlist — we'll contact you if a spot opens up."
        if is_waitlistis_waitlist
        else "Thanks — we've recorded your interest. The trade mission organizer will contact you."
    )
    return {"ok": True, "message": msg, "registration_id": r.registration_id}


async def list_registrations(db, mission_id: int):
    from sqlalchemy import select
    from app.models.trade_mission import TradeMissionRegistration

    res = await db.execute(
        select(TradeMissionRegistration)
        .where(TradeMissionRegistration.mission_id == mission_id)
        .order_by(TradeMissionRegistration.created_at.desc())
    )
    return res.scalars().all()
