from datetime import datetime, timezone, time as dtime

from fastapi import APIRouter, Depends, Query, Request, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.api.deps import require_privilege, get_client_ip
from app.models import (
    Account,
    BcSector,
    BcProfile,
    BcVenue,
    BcConnectionRequest,
    BcMeeting,
    BcFacilitator,
)
from app.schemas.business_connect import (
    SectorWithCount,
    ProfileRegister,
    ProfileUpdate,
    ProfileAdmin,
    ProfileAdminList,
    ProfileStatusUpdate,
    ProfilePhotoIn,
    ProfilePhotoOut,
    VenuePublic,
    VenueCreate,
    VenueUpdate,
    RequestAdmin,
    RequestAdminList,
    MeetingSchedule,
    MeetingUpdate,
    MeetingAdmin,
    MeetingAdminList,
    AvailabilityCheck,
    ConnectStats,
)
from app.services.business_connect import (
    list_sectors,
    register_profile,
    list_profiles,
    get_profile_by_slug,
    update_profile,
    set_profile_status,
    add_photo,
    check_availability,
    list_requests_admin,
    schedule_meeting,
    update_meeting,
    list_meetings_admin,
    connect_stats,
)
from app.services.business_connect_notify import (
    notify_meeting_scheduled,
    notify_meeting_cancelled,
    notify_profile_verified,
)

router = APIRouter(prefix="/admin/connect", tags=["admin-business-connect"])

CanView = require_privilege("appointment_view")
CanManage = require_privilege("appointment_manage")


def _actor_name(a: Account) -> str:
    return f"{a.firstname} {a.lastname}"


def _parse_time(value: str) -> dtime:
    h, m = value.split(":")[:2]
    return dtime(int(h), int(m))


def _profile_admin_dict(p: BcProfile, photos=None) -> dict:
    return {
        "profile_id": p.profile_id,
        "slug": p.slug,
        "display_name": p.display_name,
        "legal_name": p.legal_name,
        "profile_type": p.profile_type,
        "tagline": p.tagline,
        "logo_path": p.logo_path,
        "cover_image_path": p.cover_image_path,
        "about_en": p.about_en,
        "year_founded": p.year_founded,
        "employee_band": p.employee_band,
        "country": p.country,
        "province_state": p.province_state,
        "city": p.city,
        "address_line": p.address_line,
        "latitude": float(p.latitude) if p.latitude is not None else None,
        "longitude": float(p.longitude) if p.longitude is not None else None,
        "cluster": p.cluster,
        "sector_id": p.sector_id,
        "tags": p.tags or [],
        "offers_en": p.offers_en,
        "seeks_en": p.seeks_en,
        "interests": p.interests or [],
        "website": p.website,
        "whatsapp": p.whatsapp,
        "socials": p.socials or {},
        "contact_position": p.contact_position,
        "is_psf_member": p.is_psf_member,
        "is_featured": p.is_featured,
        "open_to_requests": p.open_to_requests,
        "is_exhibitor": p.is_exhibitor,
        "stand_no": p.stand_no,
        "photos": [ProfilePhotoOut.model_validate(ph) for ph in (photos or [])],
        # admin-only
        "phone": p.phone,
        "email": p.email,
        "contact_name": p.contact_name,
        "preferred_language": p.preferred_language,
        "source": p.source,
        "external_ref": p.external_ref,
        "status": p.status,
        "is_public_visible": p.is_public_visible,
        "tin": p.tin,
        "membership_no": p.membership_no,
        "verified_at": p.verified_at,
        "verified_by_name_cached": p.verified_by_name_cached,
        "created_at": p.created_at,
    }


# ---------------- Overview ----------------


@router.get("/stats", response_model=ConnectStats)
async def admin_stats(
    db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanView)
):
    return ConnectStats(**await connect_stats(db))


@router.get("/sectors", response_model=list[SectorWithCount])
async def admin_sectors(
    db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanView)
):
    rows = await list_sectors(db, with_counts=True)
    return [
        SectorWithCount(
            sector_id=s.sector_id,
            slug=s.slug,
            name_en=s.name_en,
            cluster=s.cluster,
            icon=s.icon,
            description_en=s.description_en,
            profile_count=c,
        )
        for s, c in rows
    ]


# ---------------- Profiles ----------------


@router.get("/profiles", response_model=ProfileAdminList)
async def admin_profiles(
    q: str | None = Query(None),
    status: str | None = Query(None),
    country: str | None = Query(None),
    cluster: str | None = Query(None),
    sector_id: int | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanView),
):
    rows, total = await list_profiles(
        db,
        q=q,
        country=country,
        cluster=cluster,
        sector_id=sector_id,
        status_filter=status,
        public_only=False,
        page=page,
        size=size,
    )
    return ProfileAdminList(
        items=[ProfileAdmin(**_profile_admin_dict(r)) for r in rows],
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@router.post("/profiles", response_model=ProfileAdmin, status_code=201)
async def admin_add_profile(
    payload: ProfileRegister,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanManage),
):
    """Walk-up registration: PSF staff adding someone in person, so it's
    verified immediately — a human already checked who they are."""
    p = await register_profile(
        db,
        payload=payload,
        source="staff_added",
        actor_id=actor.user_id,
        actor_name=_actor_name(actor),
    )
    return ProfileAdmin(**_profile_admin_dict(p))


@router.get("/profiles/{slug}", response_model=ProfileAdmin)
async def admin_profile(
    slug: str,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanView),
):
    p, photos = await get_profile_by_slug(db, slug, public_only=False)
    return ProfileAdmin(**_profile_admin_dict(p, photos))


@router.patch("/profiles/{profile_id}/status", response_model=ProfileAdmin)
async def admin_profile_status(
    profile_id: int,
    payload: ProfileStatusUpdate,
    request: Request,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanManage),
):
    was_verified = None
    existing = (
        await db.execute(select(BcProfile).where(BcProfile.profile_id == profile_id))
    ).scalar_one_or_none()
    if existing:
        was_verified = existing.status == "verified"

    p = await set_profile_status(
        db,
        profile_id=profile_id,
        payload=payload,
        actor_id=actor.user_id,
        actor_name=_actor_name(actor),
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )

    # Send the "you're live" SMS only on the transition into verified.
    if p.status == "verified" and not was_verified:
        await notify_profile_verified(profile=p)

    return ProfileAdmin(**_profile_admin_dict(p))


@router.patch("/profiles/{profile_id}", response_model=ProfileAdmin)
async def admin_edit_profile(
    profile_id: int,
    payload: ProfileUpdate,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanManage),
):
    p = (
        await db.execute(select(BcProfile).where(BcProfile.profile_id == profile_id))
    ).scalar_one_or_none()
    if p is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    p = await update_profile(db, profile=p, payload=payload)
    return ProfileAdmin(**_profile_admin_dict(p))


@router.post(
    "/profiles/{profile_id}/photos", response_model=ProfilePhotoOut, status_code=201
)
async def admin_add_photo(
    profile_id: int,
    payload: ProfilePhotoIn,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanManage),
):
    ph = await add_photo(
        db,
        profile_id=profile_id,
        image_path=payload.image_path,
        caption=payload.caption,
        order=payload.display_order,
    )
    return ProfilePhotoOut.model_validate(ph)


# ---------------- Requests ----------------


@router.get("/requests", response_model=RequestAdminList)
async def admin_requests(
    status: str | None = Query(None),
    kind: str | None = Query(None),
    q: str | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanView),
):
    rows, total = await list_requests_admin(
        db, status_filter=status, kind=kind, q=q, page=page, size=size
    )
    items = []
    for req, r_name, r_country, t_name, t_country in rows:
        d = RequestAdmin.model_validate(req).model_dump()
        d.update(
            requester_name=r_name,
            requester_country=r_country,
            target_name=t_name,
            target_country=t_country,
        )
        items.append(RequestAdmin(**d))
    return RequestAdminList(
        items=items,
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@router.get("/availability", response_model=AvailabilityCheck)
async def admin_availability(
    starts_at: datetime,
    ends_at: datetime,
    venue_id: int | None = Query(None),
    profile_ids: str | None = Query(None, description="comma-separated profile ids"),
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanView),
):
    ids = [int(x) for x in profile_ids.split(",") if x.strip()] if profile_ids else []
    return AvailabilityCheck(
        **await check_availability(
            db, starts_at=starts_at, ends_at=ends_at, venue_id=venue_id, profile_ids=ids
        )
    )


@router.post("/requests/{request_id}/schedule", response_model=MeetingAdmin)
async def admin_schedule(
    request_id: int,
    payload: MeetingSchedule,
    request: Request,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanManage),
):
    facilitator_name = None
    if payload.facilitator_user_id:
        f = (
            await db.execute(
                select(BcFacilitator).where(
                    BcFacilitator.user_id == payload.facilitator_user_id
                )
            )
        ).scalar_one_or_none()
        facilitator_name = f.name_cached if f else None

    m = await schedule_meeting(
        db,
        request_id=request_id,
        payload=payload,
        actor_id=actor.user_id,
        actor_name=_actor_name(actor),
        facilitator_name=facilitator_name,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )

    req = (
        await db.execute(
            select(BcConnectionRequest).where(
                BcConnectionRequest.request_id == request_id
            )
        )
    ).scalar_one()
    requester = (
        await db.execute(
            select(BcProfile).where(BcProfile.profile_id == req.requester_id)
        )
    ).scalar_one()
    target = (
        await db.execute(select(BcProfile).where(BcProfile.profile_id == req.target_id))
    ).scalar_one()

    venue_name = None
    if m.venue_id:
        v = (
            await db.execute(select(BcVenue).where(BcVenue.venue_id == m.venue_id))
        ).scalar_one_or_none()
        venue_name = v.name if v else None

    await notify_meeting_scheduled(
        meeting=m, requester=requester, target=target, venue_name=venue_name
    )

    d = MeetingAdmin.model_validate(m).model_dump()
    d.update(
        venue_name=venue_name,
        requester_name=requester.display_name,
        target_name=target.display_name,
        meeting_kind=req.meeting_kind,
        connect_purpose=req.connect_purpose,
        subject=req.subject,
    )
    return MeetingAdmin(**d)


# ---------------- Meetings ----------------


@router.get("/meetings", response_model=MeetingAdminList)
async def admin_meetings(
    status: str | None = Query(None),
    venue_id: int | None = Query(None),
    date_from: datetime | None = Query(None),
    date_to: datetime | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanView),
):
    rows, total = await list_meetings_admin(
        db,
        status_filter=status,
        venue_id=venue_id,
        date_from=date_from,
        date_to=date_to,
        page=page,
        size=size,
    )
    items = []
    for m, subject, kind, purpose, r_name, t_name, venue_name in rows:
        d = MeetingAdmin.model_validate(m).model_dump()
        d.update(
            subject=subject,
            meeting_kind=kind,
            connect_purpose=purpose,
            requester_name=r_name,
            target_name=t_name,
            venue_name=venue_name,
        )
        items.append(MeetingAdmin(**d))
    return MeetingAdminList(
        items=items,
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@router.patch("/meetings/{meeting_id}", response_model=MeetingAdmin)
async def admin_update_meeting(
    meeting_id: int,
    payload: MeetingUpdate,
    request: Request,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanManage),
):
    m = await update_meeting(
        db,
        meeting_id=meeting_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )

    req = (
        await db.execute(
            select(BcConnectionRequest).where(
                BcConnectionRequest.request_id == m.request_id
            )
        )
    ).scalar_one()
    requester = (
        await db.execute(
            select(BcProfile).where(BcProfile.profile_id == req.requester_id)
        )
    ).scalar_one()
    target = (
        await db.execute(select(BcProfile).where(BcProfile.profile_id == req.target_id))
    ).scalar_one()

    if payload.status == "cancelled":
        await notify_meeting_cancelled(meeting=m, requester=requester, target=target)

    venue_name = None
    if m.venue_id:
        v = (
            await db.execute(select(BcVenue).where(BcVenue.venue_id == m.venue_id))
        ).scalar_one_or_none()
        venue_name = v.name if v else None

    d = MeetingAdmin.model_validate(m).model_dump()
    d.update(
        venue_name=venue_name,
        requester_name=requester.display_name,
        target_name=target.display_name,
        meeting_kind=req.meeting_kind,
        connect_purpose=req.connect_purpose,
        subject=req.subject,
    )
    return MeetingAdmin(**d)


# ---------------- Venues ----------------


@router.get("/venues", response_model=list[VenuePublic])
async def admin_venues(
    db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanView)
):
    rows = (
        (
            await db.execute(
                select(BcVenue).order_by(BcVenue.display_order, BcVenue.name)
            )
        )
        .scalars()
        .all()
    )
    return [VenuePublic.model_validate(v) for v in rows]


@router.post("/venues", response_model=VenuePublic, status_code=201)
async def admin_create_venue(
    payload: VenueCreate,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanManage),
):
    exists = (
        await db.execute(select(BcVenue).where(BcVenue.slug == payload.slug))
    ).scalar_one_or_none()
    if exists:
        raise HTTPException(
            status_code=409, detail=f"Slug '{payload.slug}' already exists"
        )

    now = datetime.now(timezone.utc)
    data = payload.model_dump()
    data["open_from"] = _parse_time(data["open_from"])
    data["open_to"] = _parse_time(data["open_to"])
    v = BcVenue(**data, extra_metadata={}, created_at=now, updated_at=now)
    db.add(v)
    await db.commit()
    await db.refresh(v)
    return VenuePublic.model_validate(v)


@router.patch("/venues/{venue_id}", response_model=VenuePublic)
async def admin_update_venue(
    venue_id: int,
    payload: VenueUpdate,
    db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(CanManage),
):
    v = (
        await db.execute(select(BcVenue).where(BcVenue.venue_id == venue_id))
    ).scalar_one_or_none()
    if v is None:
        raise HTTPException(status_code=404, detail="Venue not found")

    data = payload.model_dump(exclude_unset=True)
    for key in ("open_from", "open_to"):
        if key in data and isinstance(data[key], str):
            data[key] = _parse_time(data[key])
    for k, val in data.items():
        setattr(v, k, val)
    v.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(v)
    return VenuePublic.model_validate(v)


# ---------------- Facilitators ----------------


@router.get("/facilitators")
async def admin_facilitators(
    db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanView)
):
    rows = (
        (
            await db.execute(
                select(BcFacilitator)
                .where(BcFacilitator.is_active == True)  # noqa: E712
                .order_by(BcFacilitator.name_cached)
            )
        )
        .scalars()
        .all()
    )
    return {
        "items": [
            {"user_id": f.user_id, "name": f.name_cached, "notes": f.notes}
            for f in rows
        ]
    }
