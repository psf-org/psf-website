from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.models import BcProfile, BcVenue, BcConnectionRequest, BcMeeting

from app.schemas.business_connect import (
    SectorWithCount,
    ProfileRegister,  # ← this line was missing
    ProfileCard,
    ProfileDetail,
    ProfilePhotoOut,
    ProfileList,
    ProfileUpdate,
    VenuePublic,
    RequestCreate,
    RequestCreated,
    RequestPublic,
    RequestRespond,
)

from app.services.business_connect import (
    list_sectors,
    register_profile,
    get_profile_by_slug,
    get_profile_by_manage_token,
    list_profiles,
    update_profile,
    create_request,
    get_request_by_token,
    respond_to_request,
)
from app.services.business_connect_notify import (
    notify_request_created,
    notify_request_response,
)

router = APIRouter(prefix="/public/connect", tags=["public-business-connect"])


def _profile_detail_dict(p: BcProfile, photos) -> dict:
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
        "photos": [ProfilePhotoOut.model_validate(ph) for ph in photos],
    }


# ---------------- Discovery ----------------


@router.get("/sectors", response_model=list[SectorWithCount])
async def public_sectors(db: AsyncSession = Depends(get_apex_db)):
    """Category tiles for the landing page, with live counts."""
    rows = await list_sectors(db, with_counts=True)
    out = []
    for s, count in rows:
        d = {
            "sector_id": s.sector_id,
            "slug": s.slug,
            "name_en": s.name_en,
            "cluster": s.cluster,
            "icon": s.icon,
            "description_en": s.description_en,
            "profile_count": count,
        }
        out.append(SectorWithCount(**d))
    return out


@router.get("/countries")
async def public_countries(db: AsyncSession = Depends(get_apex_db)):
    rows = (
        (
            await db.execute(
                select(BcProfile.country)
                .where(
                    BcProfile.status == "verified",
                    BcProfile.is_public_visible == True,  # noqa: E712
                )
                .distinct()
                .order_by(BcProfile.country)
            )
        )
        .scalars()
        .all()
    )
    return {"countries": list(rows)}


@router.get("/profiles", response_model=ProfileList)
async def public_profiles(
    q: str | None = Query(None),
    country: str | None = Query(None),
    cluster: str | None = Query(None),
    sector_id: int | None = Query(None),
    profile_type: str | None = Query(None),
    interest: str | None = Query(None),
    exhibitors_only: bool = Query(False),
    featured: bool = Query(False),
    page: int = Query(1, ge=1),
    size: int = Query(24, ge=1, le=60),
    db: AsyncSession = Depends(get_apex_db),
):
    rows, total = await list_profiles(
        db,
        q=q,
        country=country,
        cluster=cluster,
        sector_id=sector_id,
        profile_type=profile_type,
        interest=interest,
        exhibitors_only=exhibitors_only,
        featured_only=featured,
        public_only=True,
        page=page,
        size=size,
    )
    return ProfileList(
        items=[ProfileCard.model_validate(r) for r in rows],
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@router.get("/profiles/{slug}", response_model=ProfileDetail)
async def public_profile(slug: str, db: AsyncSession = Depends(get_apex_db)):
    p, photos = await get_profile_by_slug(db, slug, public_only=True)
    return ProfileDetail(**_profile_detail_dict(p, photos))


@router.get("/venues", response_model=list[VenuePublic])
async def public_venues(db: AsyncSession = Depends(get_apex_db)):
    rows = (
        (
            await db.execute(
                select(BcVenue)
                .where(BcVenue.is_bookable == True)  # noqa: E712
                .order_by(BcVenue.display_order, BcVenue.name)
            )
        )
        .scalars()
        .all()
    )
    return [VenuePublic.model_validate(v) for v in rows]


# ---------------- Registration ----------------


@router.post("/profiles", status_code=201)
async def public_register(
    payload: ProfileRegister,
    db: AsyncSession = Depends(get_apex_db),
):

    p = await register_profile(db, payload=payload, source="self_registered")
    return {
        "profile_id": p.profile_id,
        "slug": p.slug,
        "status": p.status,
        "manage_token": p.manage_token,
        "manage_url": f"/connect/manage/{p.manage_token}",
        "message": (
            "Thank you — your profile has been submitted. PSF reviews new profiles "
            "before they appear in the directory, usually within one working day. "
            "Save your management link so you can edit your profile and see requests."
        ),
    }


# ---------------- Meeting requests ----------------


@router.post("/requests", response_model=RequestCreated, status_code=201)
async def public_create_request(
    payload: RequestCreate,
    db: AsyncSession = Depends(get_apex_db),
):
    target, _ = await get_profile_by_slug(db, payload.target_slug, public_only=True)

    if payload.requester_id:
        requester = (
            await db.execute(
                select(BcProfile).where(BcProfile.profile_id == payload.requester_id)
            )
        ).scalar_one_or_none()
        if requester is None:
            raise HTTPException(status_code=404, detail="Your profile was not found")
    elif payload.requester:
        requester = await register_profile(
            db, payload=payload.requester, source="self_registered"
        )
    else:
        raise HTTPException(
            status_code=400,
            detail="Create a profile first, or include your details with the request.",
        )

    req = await create_request(db, payload=payload, requester=requester, target=target)
    await notify_request_created(req=req, requester=requester, target=target)

    return RequestCreated(
        request_id=req.request_id,
        reference_code=req.reference_code,
        status=req.status,
        message=(
            f"Your request has been sent to {target.display_name} (ref {req.reference_code}). "
            "They will decide whether to accept — we'll text you as soon as they reply."
        ),
    )


# ---------------- The willingness gate ----------------


@router.get("/respond/{token}")
async def public_view_request(token: str, db: AsyncSession = Depends(get_apex_db)):
    """What the target sees before deciding. Deliberately shows the requester's
    full public profile — you can't consent to meeting someone you can't see."""
    req = await get_request_by_token(db, token)
    requester = (
        await db.execute(
            select(BcProfile).where(BcProfile.profile_id == req.requester_id)
        )
    ).scalar_one()
    target = (
        await db.execute(select(BcProfile).where(BcProfile.profile_id == req.target_id))
    ).scalar_one()

    meeting = (
        await db.execute(
            select(BcMeeting).where(BcMeeting.request_id == req.request_id)
        )
    ).scalar_one_or_none()

    venue_name = None
    if meeting and meeting.venue_id:
        v = (
            await db.execute(
                select(BcVenue).where(BcVenue.venue_id == meeting.venue_id)
            )
        ).scalar_one_or_none()
        venue_name = v.name if v else None

    return {
        "request": RequestPublic.model_validate(req).model_dump(mode="json"),
        "requester": {
            "slug": requester.slug,
            "display_name": requester.display_name,
            "tagline": requester.tagline,
            "profile_type": requester.profile_type,
            "country": requester.country,
            "city": requester.city,
            "cluster": requester.cluster,
            "logo_path": requester.logo_path,
            "about_en": requester.about_en,
            "offers_en": requester.offers_en,
            "seeks_en": requester.seeks_en,
            "website": requester.website,
            "socials": requester.socials or {},
        },
        "target": {
            "display_name": target.display_name,
            "country": target.country,
        },
        "meeting": (
            {
                "reference_code": meeting.reference_code,
                "starts_at": meeting.starts_at.isoformat(),
                "ends_at": meeting.ends_at.isoformat(),
                "mode": meeting.mode,
                "meeting_link": meeting.meeting_link,
                "venue_name": venue_name,
                "status": meeting.status,
            }
            if meeting
            else None
        ),
    }


@router.post("/respond/{token}")
async def public_respond(
    token: str,
    payload: RequestRespond,
    db: AsyncSession = Depends(get_apex_db),
):
    req = await get_request_by_token(db, token)
    req = await respond_to_request(db, req=req, payload=payload)

    requester = (
        await db.execute(
            select(BcProfile).where(BcProfile.profile_id == req.requester_id)
        )
    ).scalar_one()
    target = (
        await db.execute(select(BcProfile).where(BcProfile.profile_id == req.target_id))
    ).scalar_one()
    await notify_request_response(req=req, requester=requester, target=target)

    return {
        "status": req.status,
        "reference_code": req.reference_code,
        "message": (
            "Thank you. PSF will confirm a time and venue, and text you both the details."
            if req.status == "accepted"
            else "Thank you — we've let them know, and no meeting will be scheduled."
        ),
    }


# ---------------- Self-service (no login: the token is the credential) ----------------


@router.get("/manage/{token}")
async def public_manage(token: str, db: AsyncSession = Depends(get_apex_db)):
    p = await get_profile_by_manage_token(db, token)

    sent = (
        (
            await db.execute(
                select(BcConnectionRequest)
                .where(BcConnectionRequest.requester_id == p.profile_id)
                .order_by(BcConnectionRequest.created_at.desc())
            )
        )
        .scalars()
        .all()
    )
    received = (
        (
            await db.execute(
                select(BcConnectionRequest)
                .where(BcConnectionRequest.target_id == p.profile_id)
                .order_by(BcConnectionRequest.created_at.desc())
            )
        )
        .scalars()
        .all()
    )

    # Names for the other side of each request
    other_ids = {r.target_id for r in sent} | {r.requester_id for r in received}
    names = {}
    if other_ids:
        rows = (
            await db.execute(
                select(
                    BcProfile.profile_id, BcProfile.display_name, BcProfile.slug
                ).where(BcProfile.profile_id.in_(other_ids))
            )
        ).all()
        names = {pid: {"display_name": n, "slug": s} for pid, n, s in rows}

    def _decorate(req, other_id):
        d = RequestPublic.model_validate(req).model_dump(mode="json")
        d["response_token"] = (
            req.response_token if req.target_id == p.profile_id else None
        )
        d["other"] = names.get(other_id, {"display_name": "—", "slug": None})
        return d

    return {
        "profile": _profile_detail_dict(p, []),
        "status": p.status,
        "open_to_requests": p.open_to_requests,
        "sent": [_decorate(r, r.target_id) for r in sent],
        "received": [_decorate(r, r.requester_id) for r in received],
    }


@router.patch("/manage/{token}")
async def public_manage_update(
    token: str,
    payload: ProfileUpdate,
    db: AsyncSession = Depends(get_apex_db),
):
    """Let a business edit its own profile. Changes go back to `pending` if the
    profile was previously rejected, so PSF re-checks it."""
    p = await get_profile_by_manage_token(db, token)
    p = await update_profile(db, profile=p, payload=payload)
    return {
        "ok": True,
        "status": p.status,
        "message": "Your profile has been updated.",
    }
