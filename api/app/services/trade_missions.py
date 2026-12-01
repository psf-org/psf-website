import secrets
from datetime import date, datetime, timezone

from fastapi import HTTPException
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import TradeMission, TradeMissionRegistration

PUBLIC_STATUSES = ("open", "closed", "completed")
REGISTRATION_STATUSES = ("open",)


def _now() -> datetime:
    return datetime.now(timezone.utc)


def new_share_token() -> str:
    return secrets.token_urlsafe(24)


def _not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Trade mission not found")


def accepts_registrations(m: TradeMission, today: date | None = None) -> bool:
    today = today or date.today()
    if m.status not in REGISTRATION_STATUSES or m.registration_url:
        return False
    return not (m.registration_deadline and today > m.registration_deadline)


async def get_mission(db: AsyncSession, mission_id: int) -> TradeMission:
    m = await db.get(TradeMission, mission_id)
    if m is None:
        raise _not_found()
    return m


async def get_public_by_slug(db: AsyncSession, slug: str) -> TradeMission:
    m = (await db.execute(select(TradeMission).where(
        TradeMission.slug == slug,
        TradeMission.visibility == "public",
        TradeMission.status.in_(PUBLIC_STATUSES),
    ))).scalar_one_or_none()
    if m is None:
        raise _not_found()
    return m


async def get_by_share_token(db: AsyncSession, token: str) -> TradeMission:
    if not 16 <= len(token) <= 64:
        raise _not_found()
    m = (await db.execute(select(TradeMission).where(
        TradeMission.share_token == token,
        TradeMission.visibility.in_(("public", "link")),
        TradeMission.status.in_(PUBLIC_STATUSES),
    ))).scalar_one_or_none()
    if m is None:
        raise _not_found()
    return m


async def registration_counts(db: AsyncSession) -> dict[int, int]:
    rows = (await db.execute(
        select(TradeMissionRegistration.mission_id, func.count())
        .where(TradeMissionRegistration.status != "cancelled")
        .group_by(TradeMissionRegistration.mission_id)
    )).all()
    return {mid: n for mid, n in rows}


async def list_admin(db: AsyncSession) -> list[TradeMission]:
    return list((await db.execute(select(TradeMission).order_by(TradeMission.departure_date.desc()))).scalars())


async def list_public(db: AsyncSession, *, status: str | None = None) -> list[TradeMission]:
    q = select(TradeMission).where(TradeMission.visibility == "public", TradeMission.status.in_(PUBLIC_STATUSES))
    if status:
        q = q.where(TradeMission.status == status)
    return list((await db.execute(q.order_by(TradeMission.departure_date.desc()))).scalars())


async def create(db: AsyncSession, payload, *, actor_id: int) -> TradeMission:
    now = _now()
    m = TradeMission(**payload.model_dump(), share_token=new_share_token(), created_by_user_id=actor_id,
                     created_at=now, updated_at=now)
    db.add(m)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="A mission with this code or slug already exists")
    await db.refresh(m)
    return m


async def update_mission(db: AsyncSession, mission_id: int, payload) -> TradeMission:
    m = await get_mission(db, mission_id)
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(m, k, v)
    if m.return_date < m.departure_date:
        raise HTTPException(status_code=422, detail="Return date must be on or after departure date")
    m.updated_at = _now()
    await db.commit()
    await db.refresh(m)
    return m


async def rotate_share_token(db: AsyncSession, mission_id: int) -> TradeMission:
    m = await get_mission(db, mission_id)
    m.share_token = new_share_token()
    m.updated_at = _now()
    await db.commit()
    await db.refresh(m)
    return m


async def delete(db: AsyncSession, mission_id: int) -> None:
    m = await get_mission(db, mission_id)
    await db.delete(m)
    await db.commit()


async def _take_seat(db: AsyncSession, mission_id: int) -> bool:
    row = await db.execute(
        update(TradeMission)
        .where(TradeMission.mission_id == mission_id,
               (TradeMission.max_participants.is_(None))
               | (TradeMission.current_participants < TradeMission.max_participants))
        .values(current_participants=TradeMission.current_participants + 1, updated_at=_now())
        .returning(TradeMission.current_participants)
    )
    return row.scalar_one_or_none() is not None


async def register(
    db: AsyncSession,
    mission: TradeMission,
    payload,
    *,
    source: str,
    ip_address: str | None,
    user_agent: str | None,
) -> dict:
    if not accepts_registrations(mission):
        raise HTTPException(status_code=409, detail="Registration for this mission is closed")
    email = str(payload.registrant_email).lower()
    existing = (await db.execute(select(TradeMissionRegistration).where(
        TradeMissionRegistration.mission_id == mission.mission_id,
        func.lower(TradeMissionRegistration.registrant_email) == email,
        TradeMissionRegistration.status != "cancelled",
    ))).scalar_one_or_none()
    if existing:
        return {"ok": True, "registration_id": existing.registration_id, "status": existing.status,
                "message": "You are already registered for this mission. The organiser will contact you."}

    from app.modules.trade_forms import check_answers, fields_for
    data = payload.model_dump()
    data["registrant_email"] = email
    data["answers"] = check_answers(fields_for(mission), data, data.get("answers") or {})
    seated = await _take_seat(db, mission.mission_id)
    now = _now()
    r = TradeMissionRegistration(
        mission_id=mission.mission_id, **data, status="interested" if seated else "waitlisted",
        source=source, ip_address=ip_address, user_agent=(user_agent or "")[:400] or None,
        created_at=now, updated_at=now,
    )
    db.add(r)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        return {"ok": True, "registration_id": None, "status": "interested",
                "message": "You are already registered for this mission. The organiser will contact you."}
    await db.refresh(r)
    snap = {"registration_id": r.registration_id, "status": r.status, "registrant_name": r.registrant_name,
            "registrant_email": r.registrant_email, "registrant_phone": r.registrant_phone, "company_name": r.company_name,
            "answers": dict(r.answers or {})}
    mission_snap = {"mission_id": mission.mission_id, "title_en": mission.title_en, "slug": mission.slug,
                    "lead": mission.lead_organizer_user_id}
    await _notify_organiser(db, mission_snap, snap)
    seated = snap["status"] == "interested"
    message = ("Registration received. The organiser will contact you with the next steps."
               if seated else "The mission is full, so you are on the waiting list. We will contact you if a place opens.")
    return {"ok": True, "registration_id": snap["registration_id"], "status": snap["status"], "message": message}


async def list_registrations(db: AsyncSession, mission_id: int) -> list[TradeMissionRegistration]:
    await get_mission(db, mission_id)
    return list((await db.execute(
        select(TradeMissionRegistration)
        .where(TradeMissionRegistration.mission_id == mission_id)
        .order_by(TradeMissionRegistration.created_at.desc())
    )).scalars())


async def set_registration_status(db: AsyncSession, mission_id: int, registration_id: int, status: str):
    r = await db.get(TradeMissionRegistration, registration_id)
    if r is None or r.mission_id != mission_id:
        raise HTTPException(status_code=404, detail="Registration not found")
    holds_seat = r.status in ("interested", "confirmed")
    takes_seat = status in ("interested", "confirmed")
    if holds_seat and not takes_seat:
        await db.execute(update(TradeMission).where(TradeMission.mission_id == mission_id, TradeMission.current_participants > 0)
                         .values(current_participants=TradeMission.current_participants - 1))
    elif takes_seat and not holds_seat and not await _take_seat(db, mission_id):
        await db.rollback()
        raise HTTPException(status_code=409, detail="The mission is full")
    r.status = status
    r.updated_at = _now()
    if status == "confirmed":
        r.confirmed_at = _now()
    if status == "cancelled":
        r.cancelled_at = _now()
    await db.commit()
    await db.refresh(r)
    return r


async def _notify_organiser(db: AsyncSession, m: dict, r: dict) -> None:
    """New application → an Inbox item (Messages → Inbox, "Trade mission") and an SMS to the lead organiser.
    Never blocks the registration: errors are only logged."""
    from app.core.logging import log
    from app.models import InboxMessage
    try:
        extra = "; ".join(f"{k}: {', '.join(v) if isinstance(v, list) else v}" for k, v in r["answers"].items())
        now = _now()
        db.add(InboxMessage(
            category="contact", service_category="trade_mission",
            subject=f"Trade mission application: {m['title_en']}"[:300],
            body=(f"{r['registrant_name']} ({r['company_name'] or 'no business name'}) applied for {m['title_en']}. "
                  f"Status: {r['status']}. {extra}")[:5000],
            submitter_name=r["registrant_name"], submitter_email=r["registrant_email"], submitter_phone=r["registrant_phone"],
            submitter_organization=r["company_name"], status="new", source_url=f"/trade-missions/{m['slug']}",
            extra_metadata={"mission_id": m["mission_id"], "registration_id": r["registration_id"]},
            submitted_at=now, created_at=now, updated_at=now))
        await db.commit()
    except Exception as e:  # noqa: BLE001
        await db.rollback()
        log.warning("trade_mission.notify.inbox_failed", error=str(e)[:300])
    if not m["lead"]:
        return
    try:
        from app.db.engines import AccountsSession
        from app.models import Account
        from app.modules.notify import send_sms
        async with AccountsSession() as adb:
            lead = await adb.get(Account, m["lead"])
            phone = lead.telephone if lead else None
        if phone:
            who = r["registrant_name"] + (f" ({r['company_name'][:40]})" if r["company_name"] else "")
            await send_sms(phone, f"PSF: new application for {m['title_en'][:60]}: {who}. See accounts.psf.org.rw > Trade missions.")
    except Exception as e:  # noqa: BLE001
        log.warning("trade_mission.notify.sms_failed", error=str(e)[:300])
