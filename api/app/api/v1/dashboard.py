from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.db.apex_session import get_apex_db
from app.api.deps import get_current_user
from app.models import (
    Account,
    Department,
    Role,
    Position,
    Article,
    Newsletter,
    Event,
    Banner,
    Gallery,
    Partner,
    InboxMessage,
)

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


async def _count(db: AsyncSession, stmt) -> int:
    return (await db.execute(stmt)).scalar_one() or 0


@router.get("/stats")
async def stats(
    db: AsyncSession = Depends(get_db),
    apex_db: AsyncSession = Depends(get_apex_db),
    account: Account = Depends(get_current_user),
):
    # --- Org (psf_accounts) ---
    active_staff = await _count(
        db, select(func.count(Account.user_id)).where(Account.status == "active")
    )
    departments = await _count(db, select(func.count(Department.department_code)))
    roles = await _count(db, select(func.count(Role.role_code)))
    positions = await _count(db, select(func.count(Position.position_code)))

    # --- Content (psf_apex) ---
    articles_published = await _count(
        apex_db,
        select(func.count(Article.article_id)).where(Article.status == "published"),
    )
    articles_review = await _count(
        apex_db,
        select(func.count(Article.article_id)).where(Article.status == "review"),
    )
    articles_draft = await _count(
        apex_db, select(func.count(Article.article_id)).where(Article.status == "draft")
    )
    newsletters_published = await _count(
        apex_db,
        select(func.count(Newsletter.newsletter_id)).where(
            Newsletter.status == "published"
        ),
    )
    events_total = await _count(apex_db, select(func.count(Event.event_id)))
    banners_active = await _count(
        apex_db,
        select(func.count(Banner.banner_id)).where(
            Banner.is_active == True
        ),  # noqa: E712
    )
    galleries_total = await _count(apex_db, select(func.count(Gallery.gallery_id)))
    partners_total = await _count(apex_db, select(func.count(Partner.partner_id)))

    # --- Inbox / testimonials (psf_apex) ---
    inbox_unread = await _count(
        apex_db,
        select(func.count(InboxMessage.message_id)).where(InboxMessage.status == "new"),
    )
    testimonials_pending = await _count(
        apex_db,
        select(func.count(InboxMessage.message_id)).where(
            InboxMessage.category == "testimonial",
            InboxMessage.is_testimonial_approved == False,  # noqa: E712
        ),
    )

    return {
        # org
        "active_staff": active_staff,
        "departments": departments,
        "roles": roles,
        "positions": positions,
        # content
        "articles_published": articles_published,
        "articles_review": articles_review,
        "articles_draft": articles_draft,
        "newsletters_published": newsletters_published,
        "events_total": events_total,
        "banners_active": banners_active,
        "galleries_total": galleries_total,
        "partners_total": partners_total,
        # attention
        "inbox_unread": inbox_unread,
        "testimonials_pending": testimonials_pending,
    }
