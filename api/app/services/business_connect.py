import re
import secrets
from datetime import datetime, timezone, timedelta

from fastapi import HTTPException
from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    BcSector,
    BcProfile,
    BcProfilePhoto,
    BcVenue,
    BcConnectionRequest,
    BcMeeting,
    BcFacilitator,
)
from app.services.audit import write_audit

MAX_PENDING_REQUESTS = 15
REQUEST_EXPIRY_DAYS = 21
ACTIVE_MEETING_STATUSES = ("scheduled", "checked_in")


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _token() -> str:
    return secrets.token_urlsafe(32)[:64]


def _reference() -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    return "PSF-" + "".join(secrets.choice(alphabet) for _ in range(6))


def _slugify(value: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (value or "").lower()).strip("-")
    return s[:150] or "profile"


def derive_meeting_kind(requester: BcProfile, target: BcProfile) -> str:
    gov = {"government"}
    r = requester.profile_type in gov
    t = target.profile_type in gov
    if r and t:
        return "g2g"
    if r:
        return "g2b"
    if t:
        return "b2g"
    return "b2b"


# ==================== SECTORS ====================


async def list_sectors(db: AsyncSession, *, with_counts: bool = False) -> list:
    sectors = (
        (
            await db.execute(
                select(BcSector)
                .where(BcSector.is_active == True)
                .order_by(BcSector.display_order, BcSector.name_en)  # noqa: E712
            )
        )
        .scalars()
        .all()
    )
    if not with_counts:
        return [(s, 0) for s in sectors]

    rows = (
        await db.execute(
            select(BcProfile.sector_id, func.count(BcProfile.profile_id))
            .where(
                BcProfile.status == "verified",
                BcProfile.is_public_visible == True,  # noqa: E712
            )
            .group_by(BcProfile.sector_id)
        )
    ).all()
    counts = {sid: c for sid, c in rows}
    return [(s, counts.get(s.sector_id, 0)) for s in sectors]


# ==================== PROFILES ====================


async def _unique_slug(db: AsyncSession, name: str) -> str:
    base = _slugify(name)
    slug, n = base, 2
    while (
        await db.execute(select(BcProfile.profile_id).where(BcProfile.slug == slug))
    ).scalar_one_or_none():
        slug = f"{base}-{n}"
        n += 1
    return slug


async def register_profile(
    db: AsyncSession,
    *,
    payload,
    source: str = "self_registered",
    actor_id: int | None = None,
    actor_name: str | None = None,
) -> BcProfile:
    data = payload.model_dump()
    socials = data.pop("socials", {}) or {}
    now = _now()

    dupe = (
        await db.execute(
            select(BcProfile).where(
                func.lower(BcProfile.display_name)
                == data["display_name"].strip().lower(),
                BcProfile.phone == data["phone"].strip(),
            )
        )
    ).scalar_one_or_none()
    if dupe:
        return dupe

    p = BcProfile(
        **data,
        socials={k: v for k, v in socials.items() if v},
        slug=await _unique_slug(db, data["display_name"]),
        source=source,
        manage_token=_token(),
        status="verified" if source == "staff_added" else "pending",
        is_public_visible=True,
        open_to_requests=True,
        extra_metadata={},
        created_at=now,
        updated_at=now,
    )
    if source == "staff_added":
        p.verified_at = now
        p.verified_by_user_id = actor_id
        p.verified_by_name_cached = actor_name

    db.add(p)
    await db.commit()
    await db.refresh(p)
    return p


async def _load_photos(db: AsyncSession, profile_id: int) -> list[BcProfilePhoto]:
    return list(
        (
            await db.execute(
                select(BcProfilePhoto)
                .where(BcProfilePhoto.profile_id == profile_id)
                .order_by(BcProfilePhoto.display_order, BcProfilePhoto.photo_id)
            )
        )
        .scalars()
        .all()
    )


async def get_profile_by_slug(db: AsyncSession, slug: str, *, public_only: bool = True):
    q = select(BcProfile).where(BcProfile.slug == slug)
    if public_only:
        q = q.where(
            BcProfile.status == "verified", BcProfile.is_public_visible == True
        )  # noqa: E712
    p = (await db.execute(q)).scalar_one_or_none()
    if p is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    photos = await _load_photos(db, p.profile_id)
    return p, photos


async def get_profile_by_manage_token(db: AsyncSession, token: str) -> BcProfile:
    p = (
        await db.execute(select(BcProfile).where(BcProfile.manage_token == token))
    ).scalar_one_or_none()
    if p is None:
        raise HTTPException(status_code=404, detail="Invalid link")
    return p


async def list_profiles(
    db: AsyncSession,
    *,
    q=None,
    country=None,
    cluster=None,
    sector_id=None,
    profile_type=None,
    interest=None,
    exhibitors_only=False,
    featured_only=False,
    status_filter=None,
    public_only=True,
    page=1,
    size=24,
) -> tuple[list[BcProfile], int]:
    filters = []
    if public_only:
        filters += [
            BcProfile.status == "verified",
            BcProfile.is_public_visible == True,
        ]  # noqa: E712
    elif status_filter:
        filters.append(BcProfile.status == status_filter)

    if country:
        filters.append(func.lower(BcProfile.country) == country.lower())
    if cluster:
        filters.append(BcProfile.cluster == cluster)
    if sector_id:
        filters.append(BcProfile.sector_id == sector_id)
    if profile_type:
        filters.append(BcProfile.profile_type == profile_type)
    if exhibitors_only:
        filters.append(BcProfile.is_exhibitor == True)  # noqa: E712
    if featured_only:
        filters.append(BcProfile.is_featured == True)  # noqa: E712
    if interest:
        filters.append(BcProfile.interests.contains([interest]))
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(BcProfile.display_name).like(like),
                func.lower(func.coalesce(BcProfile.tagline, "")).like(like),
                func.lower(func.coalesce(BcProfile.offers_en, "")).like(like),
                func.lower(func.coalesce(BcProfile.seeks_en, "")).like(like),
            )
        )

    base = select(BcProfile)
    if filters:
        base = base.where(and_(*filters))
    total = (
        await db.execute(select(func.count()).select_from(base.subquery()))
    ).scalar_one()
    rows = (
        (
            await db.execute(
                base.order_by(
                    BcProfile.is_featured.desc(), BcProfile.display_name.asc()
                )
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        .scalars()
        .all()
    )
    return list(rows), total


async def update_profile(db: AsyncSession, *, profile: BcProfile, payload) -> BcProfile:
    data = payload.model_dump(exclude_unset=True)
    socials = data.pop("socials", None)
    if socials is not None:
        merged = dict(profile.socials or {})
        merged.update({k: v for k, v in socials.items() if v is not None})
        profile.socials = {k: v for k, v in merged.items() if v}
    for k, v in data.items():
        setattr(profile, k, v)
    profile.updated_at = _now()
    await db.commit()
    await db.refresh(profile)
    return profile


async def set_profile_status(
    db: AsyncSession,
    *,
    profile_id,
    payload,
    actor_id,
    actor_name,
    ip=None,
    user_agent=None,
) -> BcProfile:
    p = (
        await db.execute(select(BcProfile).where(BcProfile.profile_id == profile_id))
    ).scalar_one_or_none()
    if p is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    p.status = payload.status
    if payload.is_public_visible is not None:
        p.is_public_visible = payload.is_public_visible
    if payload.is_featured is not None:
        p.is_featured = payload.is_featured
    if payload.status == "verified":
        p.verified_at = _now()
        p.verified_by_user_id = actor_id
        p.verified_by_name_cached = actor_name
    p.updated_at = _now()
    await db.commit()
    await db.refresh(p)
    await write_audit(
        user_id=actor_id,
        action_type="bc_profile_status",
        entity_type="bc_profile",
        entity_id=str(profile_id),
        after_state={"status": p.status},
        ip_address=ip,
        user_agent=user_agent,
    )
    return p


async def add_photo(
    db: AsyncSession,
    *,
    profile_id: int,
    image_path: str,
    caption: str | None,
    order: int,
) -> BcProfilePhoto:
    ph = BcProfilePhoto(
        profile_id=profile_id,
        image_path=image_path,
        caption=caption,
        display_order=order,
        created_at=_now(),
    )
    db.add(ph)
    await db.commit()
    await db.refresh(ph)
    return ph


# ==================== AVAILABILITY (overlap, no slot grid) ====================


async def find_conflicts(
    db, *, starts_at, ends_at, venue_id, profile_ids, exclude_meeting_id=None
) -> list[dict]:
    conflicts: list[dict] = []

    if venue_id:
        venue = (
            await db.execute(select(BcVenue).where(BcVenue.venue_id == venue_id))
        ).scalar_one_or_none()
        if venue is None:
            raise HTTPException(status_code=404, detail="Venue not found")
        if not venue.is_bookable:
            conflicts.append({"type": "venue_not_bookable", "venue": venue.name})
        if venue.venue_type != "virtual":
            vq = select(BcMeeting).where(
                BcMeeting.venue_id == venue_id,
                BcMeeting.status.in_(ACTIVE_MEETING_STATUSES),
                BcMeeting.starts_at < ends_at,
                BcMeeting.ends_at > starts_at,
            )
            if exclude_meeting_id:
                vq = vq.where(BcMeeting.meeting_id != exclude_meeting_id)
            for m in (await db.execute(vq)).scalars().all():
                conflicts.append(
                    {
                        "type": "venue_busy",
                        "venue": venue.name,
                        "reference_code": m.reference_code,
                        "starts_at": m.starts_at.isoformat(),
                        "ends_at": m.ends_at.isoformat(),
                    }
                )

    if profile_ids:
        pq = (
            select(BcMeeting, BcConnectionRequest)
            .join(
                BcConnectionRequest,
                BcConnectionRequest.request_id == BcMeeting.request_id,
            )
            .where(
                BcMeeting.status.in_(ACTIVE_MEETING_STATUSES),
                BcMeeting.starts_at < ends_at,
                BcMeeting.ends_at > starts_at,
                or_(
                    BcConnectionRequest.requester_id.in_(profile_ids),
                    BcConnectionRequest.target_id.in_(profile_ids),
                ),
            )
        )
        if exclude_meeting_id:
            pq = pq.where(BcMeeting.meeting_id != exclude_meeting_id)
        for m, r in (await db.execute(pq)).all():
            busy = [pid for pid in profile_ids if pid in (r.requester_id, r.target_id)]
            conflicts.append(
                {
                    "type": "profile_busy",
                    "profile_ids": busy,
                    "reference_code": m.reference_code,
                    "starts_at": m.starts_at.isoformat(),
                    "ends_at": m.ends_at.isoformat(),
                }
            )
    return conflicts


async def check_availability(
    db, *, starts_at, ends_at, venue_id=None, profile_ids=None
) -> dict:
    c = await find_conflicts(
        db,
        starts_at=starts_at,
        ends_at=ends_at,
        venue_id=venue_id,
        profile_ids=profile_ids or [],
    )
    return {"available": len(c) == 0, "conflicts": c}


# ==================== REQUESTS (willingness flow) ====================


async def create_request(
    db, *, payload, requester: BcProfile, target: BcProfile
) -> BcConnectionRequest:
    if requester.profile_id == target.profile_id:
        raise HTTPException(
            status_code=400, detail="You cannot request a meeting with yourself"
        )
    if not target.open_to_requests:
        raise HTTPException(
            status_code=409,
            detail="This profile is not currently accepting meeting requests",
        )

    pending = (
        await db.execute(
            select(func.count())
            .select_from(BcConnectionRequest)
            .where(
                BcConnectionRequest.requester_id == requester.profile_id,
                BcConnectionRequest.status == "pending",
            )
        )
    ).scalar_one()
    if pending >= MAX_PENDING_REQUESTS:
        raise HTTPException(
            status_code=429,
            detail=f"You have {pending} requests awaiting a reply. Please wait before sending more.",
        )

    dupe = (
        await db.execute(
            select(BcConnectionRequest).where(
                BcConnectionRequest.requester_id == requester.profile_id,
                BcConnectionRequest.target_id == target.profile_id,
                BcConnectionRequest.status.in_(("pending", "accepted", "scheduled")),
            )
        )
    ).scalar_one_or_none()
    if dupe:
        raise HTTPException(
            status_code=409,
            detail=f"You already have an open request with this profile (ref {dupe.reference_code}).",
        )

    now = _now()
    windows = [
        {"starts_at": w.starts_at.isoformat(), "ends_at": w.ends_at.isoformat()}
        for w in payload.proposed_windows
    ]
    req = BcConnectionRequest(
        reference_code=_reference(),
        requester_id=requester.profile_id,
        target_id=target.profile_id,
        meeting_kind=derive_meeting_kind(requester, target),
        connect_purpose=payload.connect_purpose,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        proposed_windows=windows,
        duration_minutes=payload.duration_minutes,
        mode=payload.mode,
        preferred_venue_id=payload.preferred_venue_id,
        status="pending",
        response_token=_token(),
        expires_at=now + timedelta(days=REQUEST_EXPIRY_DAYS),
        extra_metadata={},
        created_at=now,
        updated_at=now,
    )
    db.add(req)
    await db.commit()
    await db.refresh(req)
    return req


async def get_request_by_token(db, token: str) -> BcConnectionRequest:
    r = (
        await db.execute(
            select(BcConnectionRequest).where(
                BcConnectionRequest.response_token == token
            )
        )
    ).scalar_one_or_none()
    if r is None:
        raise HTTPException(status_code=404, detail="Invalid or expired link")
    return r


async def respond_to_request(
    db, *, req: BcConnectionRequest, payload
) -> BcConnectionRequest:
    if req.status != "pending":
        raise HTTPException(
            status_code=409, detail=f"This request was already {req.status}."
        )
    if req.expires_at and req.expires_at < _now():
        req.status = "expired"
        await db.commit()
        raise HTTPException(status_code=410, detail="This request has expired.")
    req.status = "accepted" if payload.action == "accept" else "declined"
    req.decline_reason = payload.decline_reason if payload.action == "decline" else None
    req.responded_at = _now()
    req.updated_at = _now()
    await db.commit()
    await db.refresh(req)
    return req


async def list_requests_admin(
    db, *, status_filter=None, kind=None, q=None, page=1, size=20
):
    Requester = BcProfile.__table__.alias("requester")
    Target = BcProfile.__table__.alias("target")
    base = (
        select(
            BcConnectionRequest,
            Requester.c.display_name.label("requester_name"),
            Requester.c.country.label("requester_country"),
            Target.c.display_name.label("target_name"),
            Target.c.country.label("target_country"),
        )
        .join(Requester, Requester.c.profile_id == BcConnectionRequest.requester_id)
        .join(Target, Target.c.profile_id == BcConnectionRequest.target_id)
    )
    filters = []
    if status_filter:
        filters.append(BcConnectionRequest.status == status_filter)
    if kind:
        filters.append(BcConnectionRequest.meeting_kind == kind)
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(Requester.c.display_name).like(like),
                func.lower(Target.c.display_name).like(like),
                func.lower(BcConnectionRequest.subject).like(like),
                func.lower(BcConnectionRequest.reference_code).like(like),
            )
        )
    if filters:
        base = base.where(and_(*filters))
    total = (
        await db.execute(select(func.count()).select_from(base.subquery()))
    ).scalar_one()
    rows = (
        await db.execute(
            base.order_by(BcConnectionRequest.created_at.desc())
            .offset((page - 1) * size)
            .limit(size)
        )
    ).all()
    return list(rows), total


# ==================== MEETINGS ====================


async def schedule_meeting(
    db,
    *,
    request_id,
    payload,
    actor_id,
    actor_name,
    facilitator_name=None,
    ip=None,
    user_agent=None,
) -> BcMeeting:
    req = (
        await db.execute(
            select(BcConnectionRequest).where(
                BcConnectionRequest.request_id == request_id
            )
        )
    ).scalar_one_or_none()
    if req is None:
        raise HTTPException(status_code=404, detail="Request not found")
    if req.status not in ("accepted", "scheduled"):
        raise HTTPException(
            status_code=409,
            detail=f"Only accepted requests can be scheduled — this one is '{req.status}'.",
        )

    existing = (
        await db.execute(select(BcMeeting).where(BcMeeting.request_id == request_id))
    ).scalar_one_or_none()
    venue_id = payload.venue_id if payload.mode == "in_person" else None
    if payload.mode == "in_person" and not venue_id:
        raise HTTPException(
            status_code=400, detail="An in-person meeting needs a venue."
        )

    conflicts = await find_conflicts(
        db,
        starts_at=payload.starts_at,
        ends_at=payload.ends_at,
        venue_id=venue_id,
        profile_ids=[req.requester_id, req.target_id],
        exclude_meeting_id=existing.meeting_id if existing else None,
    )
    if conflicts:
        raise HTTPException(
            status_code=409,
            detail={"message": "That time is not free.", "conflicts": conflicts},
        )

    now = _now()
    if existing:
        m = existing
        m.venue_id, m.starts_at, m.ends_at = (
            venue_id,
            payload.starts_at,
            payload.ends_at,
        )
        m.mode, m.meeting_link, m.status = (
            payload.mode,
            payload.meeting_link,
            "scheduled",
        )
        m.updated_at = now
    else:
        m = BcMeeting(
            request_id=req.request_id,
            reference_code=req.reference_code,
            venue_id=venue_id,
            starts_at=payload.starts_at,
            ends_at=payload.ends_at,
            mode=payload.mode,
            meeting_link=payload.meeting_link,
            status="scheduled",
            fee_amount=0,
            fee_currency="RWF",
            payment_status="not_required",
            extra_metadata={},
            created_at=now,
            updated_at=now,
        )
        db.add(m)

    m.facilitator_user_id = payload.facilitator_user_id
    m.facilitator_name_cached = facilitator_name
    m.approved_by_user_id = actor_id
    m.approved_by_name_cached = actor_name
    m.approved_at = now
    req.status = "scheduled"
    req.updated_at = now

    await db.commit()
    await db.refresh(m)
    await write_audit(
        user_id=actor_id,
        action_type="bc_meeting_scheduled",
        entity_type="bc_meeting",
        entity_id=str(m.meeting_id),
        after_state={
            "reference_code": m.reference_code,
            "starts_at": m.starts_at.isoformat(),
            "venue_id": m.venue_id,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return m


async def update_meeting(
    db, *, meeting_id, payload, actor_id, ip=None, user_agent=None
) -> BcMeeting:
    m = (
        await db.execute(select(BcMeeting).where(BcMeeting.meeting_id == meeting_id))
    ).scalar_one_or_none()
    if m is None:
        raise HTTPException(status_code=404, detail="Meeting not found")
    data = payload.model_dump(exclude_unset=True)
    if any(k in data for k in ("starts_at", "ends_at", "venue_id")):
        req = (
            await db.execute(
                select(BcConnectionRequest).where(
                    BcConnectionRequest.request_id == m.request_id
                )
            )
        ).scalar_one()
        conflicts = await find_conflicts(
            db,
            starts_at=data.get("starts_at", m.starts_at),
            ends_at=data.get("ends_at", m.ends_at),
            venue_id=data.get("venue_id", m.venue_id),
            profile_ids=[req.requester_id, req.target_id],
            exclude_meeting_id=m.meeting_id,
        )
        if conflicts:
            raise HTTPException(
                status_code=409,
                detail={"message": "That time is not free.", "conflicts": conflicts},
            )
    for k, v in data.items():
        setattr(m, k, v)
    if data.get("status") == "checked_in" and not m.checked_in_at:
        m.checked_in_at = _now()
    m.updated_at = _now()
    await db.commit()
    await db.refresh(m)
    await write_audit(
        user_id=actor_id,
        action_type="bc_meeting_updated",
        entity_type="bc_meeting",
        entity_id=str(meeting_id),
        after_state=data,
        ip_address=ip,
        user_agent=user_agent,
    )
    return m


async def list_meetings_admin(
    db,
    *,
    status_filter=None,
    venue_id=None,
    date_from=None,
    date_to=None,
    page=1,
    size=50,
):
    Requester = BcProfile.__table__.alias("requester")
    Target = BcProfile.__table__.alias("target")
    base = (
        select(
            BcMeeting,
            BcConnectionRequest.subject,
            BcConnectionRequest.meeting_kind,
            BcConnectionRequest.connect_purpose,
            Requester.c.display_name.label("requester_name"),
            Target.c.display_name.label("target_name"),
            BcVenue.name.label("venue_name"),
        )
        .join(
            BcConnectionRequest, BcConnectionRequest.request_id == BcMeeting.request_id
        )
        .join(Requester, Requester.c.profile_id == BcConnectionRequest.requester_id)
        .join(Target, Target.c.profile_id == BcConnectionRequest.target_id)
        .outerjoin(BcVenue, BcVenue.venue_id == BcMeeting.venue_id)
    )
    filters = []
    if status_filter:
        filters.append(BcMeeting.status == status_filter)
    if venue_id:
        filters.append(BcMeeting.venue_id == venue_id)
    if date_from:
        filters.append(BcMeeting.starts_at >= date_from)
    if date_to:
        filters.append(BcMeeting.starts_at <= date_to)
    if filters:
        base = base.where(and_(*filters))
    total = (
        await db.execute(select(func.count()).select_from(base.subquery()))
    ).scalar_one()
    rows = (
        await db.execute(
            base.order_by(BcMeeting.starts_at.asc())
            .offset((page - 1) * size)
            .limit(size)
        )
    ).all()
    return list(rows), total


async def connect_stats(db) -> dict:
    async def c(model, *where):
        return (
            await db.execute(select(func.count()).select_from(model).where(*where))
        ).scalar_one()

    now = _now()
    return {
        "profiles_pending": await c(BcProfile, BcProfile.status == "pending"),
        "profiles_verified": await c(BcProfile, BcProfile.status == "verified"),
        "requests_pending": await c(
            BcConnectionRequest, BcConnectionRequest.status == "pending"
        ),
        "requests_accepted": await c(
            BcConnectionRequest, BcConnectionRequest.status == "accepted"
        ),
        "meetings_upcoming": await c(
            BcMeeting, BcMeeting.status == "scheduled", BcMeeting.starts_at >= now
        ),
        "meetings_completed": await c(BcMeeting, BcMeeting.status == "completed"),
        "meetings_no_show": await c(BcMeeting, BcMeeting.status == "no_show"),
        "deals_closed": await c(BcMeeting, BcMeeting.deal_intent == "deal_closed"),
    }
