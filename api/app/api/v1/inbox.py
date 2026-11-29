from fastapi import APIRouter, Depends, Request, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.api.deps import get_current_user, require_privilege, get_client_ip
from app.models import Account
from app.schemas.inbox import PublicTestimonial, PublicTestimonialsResponse
from app.schemas import (
    PublicContactSubmission,
    PublicSuggestionSubmission,
    PublicTestimonialSubmission,
    InboxListItem,
    InboxListResponse,
    InboxDetail,
    InboxUpdate,
    InboxResponseRequest,
    TestimonialApprovalRequest,
)
from app.services.inbox import (
    submit_message,
    list_approved_testimonials,
    list_inbox,
    get_message,
    update_message,
    record_response,
    toggle_testimonial_approval,
    delete_message,
)


# ====================================================================
# PUBLIC router (no auth) — submission endpoints + testimonials read
# ====================================================================

public_router = APIRouter(prefix="/public/inbox", tags=["public-inbox"])


def _truncate(text: str, max_chars: int = 200) -> str:
    if text is None:
        return ""
    return (text[:max_chars] + "…") if len(text) > max_chars else text


@public_router.post("/contact", status_code=201)
async def submit_contact(
    payload: PublicContactSubmission,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    msg = await submit_message(
        apex_db,
        category="contact",
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        organization=payload.organization,
        subject=payload.subject,
        body=payload.body,
        service_category=payload.service_category,
        service_event_id=payload.service_event_id,
        source_url=payload.source_url,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return {"message_id": msg.message_id, "submitted_at": msg.submitted_at}


@public_router.post("/suggestion", status_code=201)
async def submit_suggestion(
    payload: PublicSuggestionSubmission,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    msg = await submit_message(
        apex_db,
        category="complaint" if payload.is_complaint else "suggestion",
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        organization=payload.organization,
        subject=payload.subject,
        body=payload.body,
        service_category=payload.service_category,
        service_event_id=payload.service_event_id,
        source_url=payload.source_url,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return {"message_id": msg.message_id, "submitted_at": msg.submitted_at}


@public_router.post("/testimonial", status_code=201)
async def submit_testimonial(
    payload: PublicTestimonialSubmission,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    msg = await submit_message(
        apex_db,
        category="testimonial",
        name=payload.name,
        email=payload.email,
        phone=payload.phone,
        organization=payload.organization,
        subject=payload.subject,
        body=payload.body,
        service_category=payload.service_category,
        service_event_id=payload.service_event_id,
        source_url=payload.source_url,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        extra_metadata={"rating": payload.rating} if payload.rating else None,
    )
    return {"message_id": msg.message_id, "submitted_at": msg.submitted_at}


@public_router.get("/testimonials", response_model=PublicTestimonialsResponse)
async def list_testimonials(
    apex_db: AsyncSession = Depends(get_apex_db),
    service_category: str | None = Query(None),
    service_event_id: int | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
):
    """Approved testimonials for the public site. No auth required."""
    rows, total = await list_approved_testimonials(
        apex_db,
        service_category=service_category,
        service_event_id=service_event_id,
        page=page,
        size=size,
    )
    return PublicTestimonialsResponse(
        items=[
            PublicTestimonial(
                message_id=m.message_id,
                display_text=m.testimonial_display_text or m.body,
                submitter_name=m.submitter_name,
                submitter_organization=m.submitter_organization,
                service_category=m.service_category,
                service_event_id=m.service_event_id,
                submitted_at=m.submitted_at,
                testimonial_approved_at=m.testimonial_approved_at,
            )
            for m in rows
        ],
        total=total,
    )


# ====================================================================
# ADMIN router (auth + inbox_manage privilege)
# ====================================================================

admin_router = APIRouter(prefix="/admin/inbox", tags=["admin-inbox"])


@admin_router.get("", response_model=InboxListResponse)
async def list_view(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("inbox_manage")),
    category: str | None = Query(None),
    status: str | None = Query(None, alias="status"),
    service_category: str | None = Query(None),
    is_testimonial: bool | None = Query(None),
    q: str | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
):
    rows, total, unread = await list_inbox(
        apex_db,
        category=category,
        status_filter=status,
        service_category=service_category,
        is_testimonial=is_testimonial,
        q=q,
        page=page,
        size=size,
    )
    return InboxListResponse(
        items=[
            InboxListItem(
                message_id=m.message_id,
                category=m.category,
                subject=m.subject,
                body_preview=_truncate(m.body),
                submitter_name=m.submitter_name,
                submitter_email=m.submitter_email,
                submitter_phone=m.submitter_phone,
                submitter_organization=m.submitter_organization,
                service_category=m.service_category,
                service_event_id=m.service_event_id,
                status=m.status,
                is_testimonial_approved=m.is_testimonial_approved,
                assigned_to_name_cached=m.assigned_to_name_cached,
                responded_at=m.responded_at,
                submitted_at=m.submitted_at,
            )
            for m in rows
        ],
        total=total,
        unread_count=unread,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@admin_router.get("/{message_id}", response_model=InboxDetail)
async def detail(
    message_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("inbox_manage")),
):
    msg = await get_message(apex_db, message_id)
    return InboxDetail.model_validate(msg)


@admin_router.patch("/{message_id}", response_model=InboxDetail)
async def update(
    message_id: int,
    payload: InboxUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("inbox_manage")),
):
    msg = await update_message(
        apex_db,
        message_id=message_id,
        payload=payload,
        actor_id=actor.user_id,
        actor_name=actor.full_name,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return InboxDetail.model_validate(msg)


@admin_router.post("/{message_id}/respond", response_model=InboxDetail)
async def respond(
    message_id: int,
    payload: InboxResponseRequest,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("inbox_manage")),
):
    msg = await record_response(
        apex_db,
        message_id=message_id,
        payload=payload,
        actor_id=actor.user_id,
        actor_name=actor.full_name,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    # Future: dispatch actual email/SMS via the response_via channel here.
    # For now we record the response text and channel; outbound delivery comes
    # in a follow-up phase when SMTP/InTouch outbound is wired.
    return InboxDetail.model_validate(msg)


@admin_router.post("/{message_id}/testimonial-approval", response_model=InboxDetail)
async def toggle_testimonial(
    message_id: int,
    payload: TestimonialApprovalRequest,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("inbox_manage")),
):
    msg = await toggle_testimonial_approval(
        apex_db,
        message_id=message_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return InboxDetail.model_validate(msg)


@admin_router.delete("/{message_id}", status_code=204)
async def delete(
    message_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("inbox_manage")),
):
    await delete_message(
        apex_db,
        message_id=message_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None
