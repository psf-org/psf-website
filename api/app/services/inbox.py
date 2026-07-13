from datetime import datetime, timezone
from sqlalchemy import select, func, or_, and_, update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException

from app.models import InboxMessage
from app.services.audit import write_audit


def _now():
    return datetime.now(timezone.utc)


# ====================================================================
# Public submission helpers
# ====================================================================


async def submit_message(
    db: AsyncSession,
    *,
    category: str,
    name: str,
    email: str | None,
    phone: str | None,
    organization: str | None,
    subject: str | None,
    body: str,
    service_category: str | None,
    service_event_id: int | None,
    source_url: str | None,
    ip: str | None,
    user_agent: str | None,
    extra_metadata: dict | None = None,
) -> InboxMessage:
    now_ts = _now()
    display_name = (name or "").strip() or "Anonymous"
    msg = InboxMessage(
        category=category,
        subject=subject,
        body=body,
        submitter_name=display_name,
        submitter_email=(email or None),
        submitter_phone=(phone or None),
        submitter_organization=organization,
        service_category=service_category,
        service_event_id=service_event_id,
        status="new",
        source_url=source_url,
        submitter_ip=ip,
        submitter_user_agent=(user_agent or "")[:500] or None,
        extra_metadata=extra_metadata or {},
        submitted_at=now_ts,
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    return msg


# ====================================================================
# Public testimonials (read)
# ====================================================================


async def list_approved_testimonials(
    db: AsyncSession,
    *,
    service_category: str | None = None,
    service_event_id: int | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[InboxMessage], int]:
    filters = [InboxMessage.is_testimonial_approved.is_(True)]
    if service_category:
        filters.append(InboxMessage.service_category == service_category)
    if service_event_id:
        filters.append(InboxMessage.service_event_id == service_event_id)

    stmt = select(InboxMessage).where(and_(*filters))
    count_stmt = select(func.count(InboxMessage.message_id)).where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    rows = (
        (
            await db.execute(
                stmt.order_by(InboxMessage.testimonial_approved_at.desc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        .scalars()
        .all()
    )
    return list(rows), total


# ====================================================================
# Admin
# ====================================================================


async def list_inbox(
    db: AsyncSession,
    *,
    category: str | None = None,
    status_filter: str | None = None,
    service_category: str | None = None,
    is_testimonial: bool | None = None,
    q: str | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[InboxMessage], int, int]:
    filters = []
    if category:
        filters.append(InboxMessage.category == category)
    if status_filter:
        filters.append(InboxMessage.status == status_filter)
    if service_category:
        filters.append(InboxMessage.service_category == service_category)
    if is_testimonial is True:
        filters.append(InboxMessage.is_testimonial_approved.is_(True))
    elif is_testimonial is False:
        filters.append(InboxMessage.is_testimonial_approved.is_(False))
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(InboxMessage.subject).like(like),
                func.lower(InboxMessage.body).like(like),
                func.lower(InboxMessage.submitter_name).like(like),
                func.lower(func.coalesce(InboxMessage.submitter_email, "")).like(like),
                func.lower(func.coalesce(InboxMessage.submitter_organization, "")).like(
                    like
                ),
            )
        )

    stmt = select(InboxMessage)
    if filters:
        stmt = stmt.where(and_(*filters))

    count_stmt = select(func.count(InboxMessage.message_id))
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    # Unread count (global, regardless of filters)
    unread = (
        await db.execute(
            select(func.count(InboxMessage.message_id)).where(
                InboxMessage.status == "new"
            )
        )
    ).scalar_one()

    rows = (
        (
            await db.execute(
                stmt.order_by(InboxMessage.submitted_at.desc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        .scalars()
        .all()
    )

    return list(rows), total, unread


async def get_message(db: AsyncSession, message_id: int) -> InboxMessage:
    msg = (
        await db.execute(
            select(InboxMessage).where(InboxMessage.message_id == message_id)
        )
    ).scalar_one_or_none()
    if msg is None:
        raise HTTPException(status_code=404, detail="Message not found")
    return msg


async def update_message(
    db: AsyncSession,
    *,
    message_id: int,
    payload,
    actor_id: int,
    actor_name: str | None,
    ip: str | None,
    user_agent: str | None,
) -> InboxMessage:
    msg = await get_message(db, message_id)
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return msg

    # If reassigning, capture the assignee name
    if "assigned_to_user_id" in updates and updates["assigned_to_user_id"] is not None:
        # NOTE: In a fully wired-up version we'd look up the assignee's name from
        # psf_accounts. For now we just record the ID and let the frontend display.
        # If you want the name cached here, accept an assignee_name on the payload.
        pass

    before = {k: getattr(msg, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(msg, k, v)
    msg.updated_at = _now()
    await db.commit()
    await db.refresh(msg)

    await write_audit(
        user_id=actor_id,
        action_type="inbox_message_updated",
        entity_type="inbox_message",
        entity_id=str(message_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in updates.items()},
        ip_address=ip,
        user_agent=user_agent,
    )
    return msg


async def record_response(
    db: AsyncSession,
    *,
    message_id: int,
    payload,
    actor_id: int,
    actor_name: str | None,
    ip: str | None,
    user_agent: str | None,
) -> InboxMessage:
    msg = await get_message(db, message_id)
    now_ts = _now()

    # 1) ALWAYS record the response first — never lose staff work to a delivery blip.
    msg.response_text = payload.response_text
    msg.response_via = payload.response_via
    msg.responded_at = now_ts
    msg.responded_by_user_id = actor_id
    msg.responded_by_name_cached = actor_name
    if payload.mark_resolved:
        msg.status = "resolved"
    msg.updated_at = now_ts

    # 2) Attempt delivery (SMS) as a side-effect. Status recorded in extra_metadata.
    delivery_status = "recorded"  # default for email/phone/none
    delivery_error = None
    if payload.response_via == "sms":
        if not msg.submitter_phone:
            delivery_status = "no_phone"
            delivery_error = "No phone number on this message."
        else:
            from app.services.sms import send_sms_intouch

            result = await send_sms_intouch(
                phone_number=msg.submitter_phone,
                message=payload.response_text,
            )
            if result.get("ok"):
                delivery_status = "sms_sent"
            else:
                delivery_status = "sms_failed"
                delivery_error = result.get("error")

    # Stash delivery outcome in metadata so the UI can show it + allow retry.
    meta = dict(msg.extra_metadata or {})
    meta["last_delivery"] = {
        "status": delivery_status,
        "error": delivery_error,
        "at": now_ts.isoformat(),
        "via": payload.response_via,
    }
    msg.extra_metadata = meta

    await db.commit()
    await db.refresh(msg)

    await write_audit(
        user_id=actor_id,
        action_type="inbox_message_responded",
        entity_type="inbox_message",
        entity_id=str(message_id),
        after_state={"response_via": payload.response_via, "delivery": delivery_status},
        ip_address=ip,
        user_agent=user_agent,
    )
    return msg


async def toggle_testimonial_approval(
    db: AsyncSession,
    *,
    message_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> InboxMessage:
    msg = await get_message(db, message_id)
    before_approved = msg.is_testimonial_approved
    now_ts = _now()

    msg.is_testimonial_approved = payload.approved
    if payload.approved:
        msg.testimonial_approved_at = now_ts
        msg.testimonial_approved_by_user_id = actor_id
        if payload.display_text:
            msg.testimonial_display_text = payload.display_text
    else:
        msg.testimonial_approved_at = None
        msg.testimonial_approved_by_user_id = None
        # Keep display_text override even when unapproved (preserves the admin's edit)
    msg.updated_at = now_ts
    await db.commit()
    await db.refresh(msg)

    await write_audit(
        user_id=actor_id,
        action_type=(
            "inbox_testimonial_approved"
            if payload.approved
            else "inbox_testimonial_unapproved"
        ),
        entity_type="inbox_message",
        entity_id=str(message_id),
        before_state={"is_testimonial_approved": before_approved},
        after_state={"is_testimonial_approved": payload.approved},
        ip_address=ip,
        user_agent=user_agent,
    )
    return msg


async def delete_message(
    db: AsyncSession,
    *,
    message_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> None:
    msg = await get_message(db, message_id)
    snapshot = {
        "message_id": msg.message_id,
        "category": msg.category,
        "submitter_name": msg.submitter_name,
        "subject": msg.subject,
    }
    await db.delete(msg)
    await db.commit()
    await write_audit(
        user_id=actor_id,
        action_type="inbox_message_deleted",
        entity_type="inbox_message",
        entity_id=str(message_id),
        before_state=snapshot,
        ip_address=ip,
        user_agent=user_agent,
    )
