from datetime import datetime, timezone, date
from sqlalchemy import select, func, update as sql_update, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.db.session import AsyncSessionLocal
from app.models import Cluster, ClusterLeader, Association, Account
from app.services.audit import write_audit


def _now() -> datetime:
    return datetime.now(timezone.utc)


# ====================================================================
# Cross-DB staff lookup
# ====================================================================
# staff_user_id refs accounts.user_id in psf_accounts DB.
# We can't FK across databases — validate via separate session.
# ====================================================================


async def _fetch_staff_snapshot(user_id: int) -> dict:
    """Verify user exists in psf_accounts and return name/email/position snapshot."""
    async with AsyncSessionLocal() as accounts_db:
        acct = (
            await accounts_db.execute(select(Account).where(Account.user_id == user_id))
        ).scalar_one_or_none()
    if acct is None:
        raise HTTPException(
            status_code=400, detail=f"PSF staff with user_id={user_id} not found"
        )
    return {
        "staff_name": getattr(acct, "full_name", None)
        or getattr(acct, "name", None)
        or acct.email,
        "staff_email": acct.email,
        "staff_position": getattr(acct, "position_code", None)
        or getattr(acct, "position_name", None),
        "staff_photo": getattr(acct, "avatar_path", None)
        or getattr(acct, "photo_path", None),
    }


# ====================================================================
# Cluster CRUD (no create — 5 are seeded; no delete — fixed taxonomy)
# ====================================================================


async def list_clusters_admin(db: AsyncSession) -> list[dict]:
    rows = (
        (await db.execute(select(Cluster).order_by(Cluster.display_order.asc())))
        .scalars()
        .all()
    )
    items = []
    for c in rows:
        # current leader
        current = (
            await db.execute(
                select(ClusterLeader).where(
                    ClusterLeader.cluster_id == c.cluster_id,
                    ClusterLeader.is_current == True,  # noqa: E712
                )
            )
        ).scalar_one_or_none()

        leader_count = (
            await db.execute(
                select(func.count(ClusterLeader.leader_id)).where(
                    ClusterLeader.cluster_id == c.cluster_id
                )
            )
        ).scalar_one()

        assoc_count = (
            await db.execute(
                select(func.count(Association.association_id)).where(
                    Association.cluster_id == c.cluster_id,
                    Association.status == "active",
                )
            )
        ).scalar_one()

        items.append(
            {
                "cluster_id": c.cluster_id,
                "cluster_code": c.cluster_code,
                "slug": c.slug,
                "name_en": c.name_en,
                "status": c.status,
                "associations_publicly_visible": c.associations_publicly_visible,
                "current_leader_name": current.staff_name_cached if current else None,
                "leader_count": leader_count,
                "association_count": assoc_count,
                "display_order": c.display_order,
            }
        )
    return items


async def get_cluster(db: AsyncSession, cluster_id: int) -> Cluster:
    c = (
        await db.execute(select(Cluster).where(Cluster.cluster_id == cluster_id))
    ).scalar_one_or_none()
    if c is None:
        raise HTTPException(status_code=404, detail=f"Cluster {cluster_id} not found")
    return c


async def get_cluster_by_slug(db: AsyncSession, slug: str) -> Cluster:
    c = (
        await db.execute(select(Cluster).where(Cluster.slug == slug))
    ).scalar_one_or_none()
    if c is None:
        raise HTTPException(status_code=404, detail=f"Cluster '{slug}' not found")
    return c


async def get_cluster_full(db: AsyncSession, cluster_id: int) -> dict:
    c = await get_cluster(db, cluster_id)
    leaders = (
        (
            await db.execute(
                select(ClusterLeader)
                .where(ClusterLeader.cluster_id == cluster_id)
                .order_by(ClusterLeader.term_start.desc())
            )
        )
        .scalars()
        .all()
    )
    associations = (
        (
            await db.execute(
                select(Association)
                .where(Association.cluster_id == cluster_id)
                .order_by(
                    Association.display_order.asc(), Association.association_name.asc()
                )
            )
        )
        .scalars()
        .all()
    )
    return {
        **{col.name: getattr(c, col.name) for col in c.__table__.columns},
        "leaders": list(leaders),
        "associations": list(associations),
    }


async def update_cluster(
    db: AsyncSession,
    *,
    cluster_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Cluster:
    c = await get_cluster(db, cluster_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return c

    before = {k: getattr(c, k, None) for k in updates.keys()}
    for k, v in updates.items():
        setattr(c, k, v)
    c.updated_at = _now()
    await db.commit()
    await db.refresh(c)

    await write_audit(
        user_id=actor_id,
        action_type="cluster_updated",
        entity_type="cluster",
        entity_id=str(cluster_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in updates.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return c


async def set_cluster_cover(
    db: AsyncSession,
    *,
    cluster_id: int,
    cover_path: str,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Cluster:
    c = await get_cluster(db, cluster_id)
    before = c.cover_image_path
    c.cover_image_path = cover_path
    c.updated_at = _now()
    await db.commit()
    await db.refresh(c)
    await write_audit(
        user_id=actor_id,
        action_type="cluster_cover_updated",
        entity_type="cluster",
        entity_id=str(cluster_id),
        before_state={"cover_image_path": before},
        after_state={"cover_image_path": cover_path},
        ip_address=ip,
        user_agent=user_agent,
    )
    return c


# ====================================================================
# Cluster Leaders timeline
# ====================================================================


async def list_leaders(db: AsyncSession, cluster_id: int) -> list[ClusterLeader]:
    rows = (
        (
            await db.execute(
                select(ClusterLeader)
                .where(ClusterLeader.cluster_id == cluster_id)
                .order_by(ClusterLeader.term_start.desc())
            )
        )
        .scalars()
        .all()
    )
    return list(rows)


async def get_current_leader(db: AsyncSession, cluster_id: int) -> ClusterLeader | None:
    return (
        await db.execute(
            select(ClusterLeader).where(
                ClusterLeader.cluster_id == cluster_id,
                ClusterLeader.is_current == True,  # noqa: E712
            )
        )
    ).scalar_one_or_none()


async def add_leader(
    db: AsyncSession,
    *,
    cluster_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> ClusterLeader:
    """Adds a new leader. If a current leader exists, closes their term to (new.term_start - 1 day)."""
    from datetime import timedelta

    await get_cluster(db, cluster_id)
    if payload.staff_user_id:
        snap = await _fetch_staff_snapshot(payload.staff_user_id)
    else:
        snap = {"staff_name": payload.leader_name, "staff_email": None, "staff_position": payload.title, "staff_photo": None}
    name = payload.leader_name or snap["staff_name"]
    historical = payload.term_end is not None
    current = await get_current_leader(db, cluster_id)
    if historical:
        overlap = (
            await db.execute(
                select(ClusterLeader.leader_id).where(
                    ClusterLeader.cluster_id == cluster_id,
                    ClusterLeader.term_start <= payload.term_end,
                    func.coalesce(ClusterLeader.term_end, date.max) >= payload.term_start,
                )
            )
        ).first()
        if overlap:
            raise HTTPException(status_code=409, detail="This term overlaps another leader's term")
    elif current is not None:
        if current.term_start >= payload.term_start:
            raise HTTPException(
                status_code=400,
                detail=f"New leader's term_start ({payload.term_start}) must be after current "
                f"leader's term_start ({current.term_start})",
            )
        current.term_end = payload.term_start - timedelta(days=1)
        current.is_current = False
        current.updated_at = _now()

    now_ts = _now()
    leader = ClusterLeader(
        cluster_id=cluster_id,
        staff_user_id=payload.staff_user_id,
        staff_name_cached=name,
        staff_email_cached=snap["staff_email"],
        staff_position_cached=snap["staff_position"],
        staff_photo_path=payload.photo_path or snap["staff_photo"],
        organization=payload.organization,
        title=payload.title,
        bio_en=payload.bio_en,
        bio_rw=payload.bio_rw,
        bio_fr=payload.bio_fr,
        achievements_en=payload.achievements_en,
        achievements_rw=payload.achievements_rw,
        achievements_fr=payload.achievements_fr,
        term_start=payload.term_start,
        term_end=payload.term_end,
        is_current=not historical,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(leader)
    await db.commit()
    await db.refresh(leader)

    await write_audit(
        user_id=actor_id,
        action_type="cluster_leader_added",
        entity_type="cluster_leader",
        entity_id=str(leader.leader_id),
        after_state={
            "cluster_id": cluster_id,
            "staff_user_id": payload.staff_user_id,
            "staff_name": name,
            "title": payload.title,
            "term_start": str(payload.term_start),
            "replaced_leader_id": current.leader_id if current and not historical else None,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return leader


async def update_leader(
    db: AsyncSession,
    *,
    leader_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> ClusterLeader:
    leader = (
        await db.execute(
            select(ClusterLeader).where(ClusterLeader.leader_id == leader_id)
        )
    ).scalar_one_or_none()
    if leader is None:
        raise HTTPException(status_code=404, detail="Leader not found")

    updates = payload.model_dump(exclude_unset=True)
    if "leader_name" in updates:
        updates["staff_name_cached"] = updates.pop("leader_name")
    if "photo_path" in updates:
        updates["staff_photo_path"] = updates.pop("photo_path")
    if not updates:
        return leader

    before = {k: getattr(leader, k, None) for k in updates.keys()}

    # term_end → is_current = False; term_end=None → is_current = True (and verify no other current)
    if "term_end" in updates:
        if updates["term_end"] is None:
            # Reopening this leader as current — make sure no other current exists for cluster
            existing_current = await get_current_leader(db, leader.cluster_id)
            if existing_current and existing_current.leader_id != leader.leader_id:
                raise HTTPException(
                    status_code=400,
                    detail=f"Cannot mark this leader as current — leader {existing_current.leader_id} "
                    f"is already current for this cluster. Close that term first.",
                )
            leader.is_current = True
        else:
            leader.is_current = False

    for k, v in updates.items():
        setattr(leader, k, v)
    leader.updated_at = _now()
    await db.commit()
    await db.refresh(leader)

    await write_audit(
        user_id=actor_id,
        action_type="cluster_leader_updated",
        entity_type="cluster_leader",
        entity_id=str(leader_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in updates.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return leader


async def delete_leader(
    db: AsyncSession,
    *,
    leader_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    leader = (
        await db.execute(
            select(ClusterLeader).where(ClusterLeader.leader_id == leader_id)
        )
    ).scalar_one_or_none()
    if leader is None:
        raise HTTPException(status_code=404, detail="Leader not found")
    if leader.is_current:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete the current leader. Close their term first (set term_end), "
            "then delete or archive.",
        )
    snapshot = {
        "leader_id": leader.leader_id,
        "cluster_id": leader.cluster_id,
        "staff_name": leader.staff_name_cached,
        "term": f"{leader.term_start}–{leader.term_end}",
    }
    await db.delete(leader)
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="cluster_leader_deleted",
        entity_type="cluster_leader",
        entity_id=str(leader_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )


# ====================================================================
# Associations
# ====================================================================


async def list_associations(db: AsyncSession, cluster_id: int) -> list[Association]:
    rows = (
        (
            await db.execute(
                select(Association)
                .where(Association.cluster_id == cluster_id)
                .order_by(
                    Association.display_order.asc(), Association.association_name.asc()
                )
            )
        )
        .scalars()
        .all()
    )
    return list(rows)


async def get_association(db: AsyncSession, association_id: int) -> Association:
    a = (
        await db.execute(
            select(Association).where(Association.association_id == association_id)
        )
    ).scalar_one_or_none()
    if a is None:
        raise HTTPException(status_code=404, detail="Association not found")
    return a


async def create_association(
    db: AsyncSession,
    *,
    cluster_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Association:
    await get_cluster(db, cluster_id)  # 404 if cluster missing

    managed_name = None
    managed_email = None
    if payload.managed_by_user_id:
        snap = await _fetch_staff_snapshot(payload.managed_by_user_id)
        managed_name = snap["staff_name"]
        managed_email = snap["staff_email"]

    now_ts = _now()
    assoc = Association(
        cluster_id=cluster_id,
        managed_by_name_cached=managed_name,
        managed_by_email_cached=managed_email,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
        **payload.model_dump(),
    )
    db.add(assoc)
    await db.commit()
    await db.refresh(assoc)

    await write_audit(
        user_id=actor_id,
        action_type="association_created",
        entity_type="association",
        entity_id=str(assoc.association_id),
        after_state={
            "cluster_id": cluster_id,
            "association_name": assoc.association_name,
            "leader_name": assoc.leader_name,
            "managed_by_user_id": assoc.managed_by_user_id,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return assoc


async def update_association(
    db: AsyncSession,
    *,
    association_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Association:
    a = await get_association(db, association_id)

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return a

    # If managed_by_user_id changes, refresh the cache
    if "managed_by_user_id" in updates:
        if updates["managed_by_user_id"] is None:
            a.managed_by_name_cached = None
            a.managed_by_email_cached = None
        else:
            snap = await _fetch_staff_snapshot(updates["managed_by_user_id"])
            a.managed_by_name_cached = snap["staff_name"]
            a.managed_by_email_cached = snap["staff_email"]

    before = {k: getattr(a, k, None) for k in updates.keys()}
    for k, v in updates.items():
        setattr(a, k, v)
    a.updated_at = _now()
    await db.commit()
    await db.refresh(a)

    await write_audit(
        user_id=actor_id,
        action_type="association_updated",
        entity_type="association",
        entity_id=str(association_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in updates.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return a


async def delete_association(
    db: AsyncSession,
    *,
    association_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    a = await get_association(db, association_id)
    snapshot = {
        "association_id": a.association_id,
        "cluster_id": a.cluster_id,
        "association_name": a.association_name,
    }
    await db.delete(a)
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="association_deleted",
        entity_type="association",
        entity_id=str(association_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )


# ====================================================================
# Public-side aggregator
# ====================================================================


async def fetch_public_clusters(db: AsyncSession) -> list[dict]:
    rows = (
        (
            await db.execute(
                select(Cluster)
                .where(Cluster.status == "active")
                .order_by(Cluster.display_order.asc())
            )
        )
        .scalars()
        .all()
    )

    out = []
    for c in rows:
        current = await get_current_leader(db, c.cluster_id)
        # Count of associations visible to public for this cluster
        if c.associations_publicly_visible:
            assoc_count = (
                await db.execute(
                    select(func.count(Association.association_id)).where(
                        Association.cluster_id == c.cluster_id,
                        Association.is_publicly_visible == True,  # noqa: E712
                        Association.status == "active",
                    )
                )
            ).scalar_one()
        else:
            assoc_count = 0

        out.append(
            {
                "cluster_id": c.cluster_id,
                "cluster_code": c.cluster_code,
                "slug": c.slug,
                "name_en": c.name_en,
                "name_rw": c.name_rw,
                "name_fr": c.name_fr,
                "tagline_en": c.tagline_en,
                "icon_image_path": c.icon_image_path,
                "cover_image_path": c.cover_image_path,
                "accent_color": (c.extra_metadata or {}).get("color_accent"),
                "current_leader_name": current.staff_name_cached if current else None,
                "association_count": assoc_count,
            }
        )
    return out


async def fetch_public_cluster_detail(db: AsyncSession, slug: str) -> dict:
    c = await get_cluster_by_slug(db, slug)
    if c.status != "active":
        raise HTTPException(status_code=404, detail="Cluster not available")

    leaders_all = (
        (
            await db.execute(
                select(ClusterLeader)
                .where(ClusterLeader.cluster_id == c.cluster_id)
                .order_by(ClusterLeader.term_start.desc())
            )
        )
        .scalars()
        .all()
    )
    current = next((l for l in leaders_all if l.is_current), None)

    associations_public = []
    if c.associations_publicly_visible:
        associations_public = (
            (
                await db.execute(
                    select(Association)
                    .where(
                        Association.cluster_id == c.cluster_id,
                        Association.is_publicly_visible == True,  # noqa: E712
                        Association.status == "active",
                    )
                    .order_by(
                        Association.is_featured.desc(),
                        Association.display_order.asc(),
                        Association.association_name.asc(),
                    )
                )
            )
            .scalars()
            .all()
        )

    return {
        "cluster_id": c.cluster_id,
        "cluster_code": c.cluster_code,
        "slug": c.slug,
        "name_en": c.name_en,
        "name_rw": c.name_rw,
        "name_fr": c.name_fr,
        "tagline_en": c.tagline_en,
        "description_en": c.description_en,
        "content_en": c.content_en,
        "cover_image_path": c.cover_image_path,
        "icon_image_path": c.icon_image_path,
        "accent_color": (c.extra_metadata or {}).get("color_accent"),
        "current_leader": current,
        "leadership_history": [l for l in leaders_all if not l.is_current],
        "associations_publicly_visible": c.associations_publicly_visible,
        "associations": list(associations_public),
    }


async def request_associations_list(
    db: AsyncSession,
    *,
    slug: str,
    payload,
    ip_address: str | None,
    user_agent: str | None,
) -> dict:
    """
    Visitor requests the association list for a cluster whose associations
    are not publicly visible. Routes an inbox message to the cluster's
    current leader so they can decide what (if anything) to share back.
    """
    from app.models.inbox import (
        InboxMessage,
    )  # adjust import path to match your inbox module

    cluster = await get_cluster_by_slug(db, slug)
    if cluster.status != "active":
        raise HTTPException(status_code=404, detail="Cluster not available")

    # If the list IS already public, redirect logically — return ok with hint
    if cluster.associations_publicly_visible:
        return {
            "ok": True,
            "message": "This cluster's associations are publicly listed below — no request needed.",
            "request_id": None,
        }

    # Find current leader to route to
    current = await get_current_leader(db, cluster.cluster_id)
    routed_to = current.staff_user_id if current else None
    routed_name = current.staff_name_cached if current else None

    body = (
        f"Visitor is requesting the list of associations under the "
        f"{cluster.name_en} cluster.\n\n"
        f"REQUESTER: {payload.requester_name}\n"
        f"EMAIL: {payload.requester_email}\n"
        f"PHONE: {payload.phone or '—'}\n"
        f"ORGANIZATION: {payload.organization or '—'}\n\n"
        f"PURPOSE / CONTEXT:\n{payload.purpose}\n\n"
        f"--\n"
        f"Decide what to share: respond directly via email, or contact the "
        f"requester through your preferred channel. You may also choose to "
        f"flip the cluster's 'Associations publicly visible' toggle if the "
        f"list should be open to everyone going forward."
    )

    now = datetime.now(timezone.utc)
    msg = InboxMessage(
        submitter_name=payload.requester_name,
        submitter_email=payload.requester_email,
        submitter_phone=payload.phone,
        submitter_organization=payload.organization,
        subject=f"[Cluster] Associations list request — {cluster.name_en}",
        body=body,
        category="contact",
        service_category="cluster_request",
        status="new",
        priority="normal",
        routed_to_user_id=routed_to,
        routed_to_name_cached=routed_name,
        source_url=f"/clusters/{slug}",
        ip_address=ip_address,
        user_agent=user_agent,
        extra_metadata={
            "cluster_id": cluster.cluster_id,
            "cluster_slug": cluster.slug,
            "request_type": "associations_list",
        },
        submitted_at=now,
        created_at=now,
        updated_at=now,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)

    return {
        "ok": True,
        "message": "Your request has been sent. The cluster lead will respond directly to your email.",
        "request_id": msg.message_id,
    }
