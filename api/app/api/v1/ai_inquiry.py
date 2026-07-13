from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request, Query
from pydantic import BaseModel, Field
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.api.deps import get_client_ip, require_privilege
from app.models import AiInquiry, Account


# ============================================================
# PUBLIC router — capture questions from the "Ask AI" popup
# ============================================================

public_router = APIRouter(prefix="/public/ai", tags=["public-ai"])


class AiInquiryIn(BaseModel):
    question: str = Field(min_length=3, max_length=2000)
    context_url: str | None = Field(None, max_length=500)
    name: str | None = Field(None, max_length=300)
    email: str | None = Field(None, max_length=300)
    language: str | None = "en"


@public_router.post("/inquiry", status_code=201)
async def submit_ai_inquiry(
    payload: AiInquiryIn,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    row = AiInquiry(
        question=payload.question.strip(),
        context_url=payload.context_url,
        submitter_name=(payload.name or "").strip() or None,
        submitter_email=(payload.email or "").strip() or None,
        language=payload.language or "en",
        status="new",
        ip_address=get_client_ip(request),
        user_agent=(request.headers.get("user-agent") or "")[:400] or None,
        created_at=datetime.now(timezone.utc),
    )
    apex_db.add(row)
    await apex_db.commit()
    await apex_db.refresh(row)
    return {
        "inquiry_id": row.inquiry_id,
        "message": "Thanks — your question is saved. We'll follow up.",
    }


# ============================================================
# ADMIN router — view captured questions
# ============================================================

admin_router = APIRouter(prefix="/admin/ai-inquiries", tags=["admin-ai"])


@admin_router.get("")
async def list_ai_inquiries(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("inbox_manage")),
    status: str | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(30, ge=1, le=100),
):
    filters = []
    if status:
        filters.append(AiInquiry.status == status)

    stmt = select(AiInquiry)
    count_stmt = select(func.count(AiInquiry.inquiry_id))
    if filters:
        stmt = stmt.where(and_(*filters))
        count_stmt = count_stmt.where(and_(*filters))

    total = (await apex_db.execute(count_stmt)).scalar_one()
    rows = (
        (
            await apex_db.execute(
                stmt.order_by(AiInquiry.created_at.desc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        .scalars()
        .all()
    )
    return {
        "items": [
            {
                "inquiry_id": r.inquiry_id,
                "question": r.question,
                "context_url": r.context_url,
                "submitter_name": r.submitter_name,
                "submitter_email": r.submitter_email,
                "language": r.language,
                "status": r.status,
                "answer": r.answer,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "answered_at": r.answered_at.isoformat() if r.answered_at else None,
            }
            for r in rows
        ],
        "total": total,
        "page": page,
        "size": size,
        "pages": (total + size - 1) // size if total else 0,
    }
