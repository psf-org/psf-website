from datetime import datetime, timezone
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from pydantic import BaseModel, EmailStr, Field, field_validator
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, require_privilege
from app.db.apex_session import get_apex_db
from app.models import Account, AiInquiry
from app.modules.assistant.engine import answer as find_answer

public_router = APIRouter(prefix="/public/ai", tags=["public-ai"])
admin_router = APIRouter(prefix="/admin/ai-inquiries", tags=["admin-ai"])


class AiInquiryIn(BaseModel):
    question: str = Field(min_length=3, max_length=2000)
    context_url: str | None = Field(None, max_length=500)
    name: str | None = Field(None, max_length=300)
    email: EmailStr | None = None
    language: str | None = "en"
    website: str | None = Field(None, max_length=200)

    @field_validator("email", mode="before")
    @classmethod
    def _blank(cls, v):
        return v or None


@public_router.post("/inquiry", status_code=201)
async def submit_ai_inquiry(payload: AiInquiryIn, request: Request, apex_db: AsyncSession = Depends(get_apex_db)):
    lang = (payload.language or "en")[:2].lower()
    if payload.website:
        return {"inquiry_id": None, "message": "Thanks.", "answer": "", "links": [], "confidence": 0, "source": "fallback"}
    found = await find_answer(apex_db, payload.question.strip(), lang)
    row = AiInquiry(
        question=payload.question.strip(), context_url=payload.context_url,
        submitter_name=(payload.name or "").strip() or None, submitter_email=str(payload.email) if payload.email else None,
        language=lang, status="new" if found.source == "fallback" else "auto_answered",
        auto_answer=found.text, answer_source=found.source, confidence=found.confidence, topic=found.topic,
        ip_address=get_client_ip(request), user_agent=(request.headers.get("user-agent") or "")[:400] or None,
        created_at=datetime.now(timezone.utc),
    )
    apex_db.add(row)
    await apex_db.commit()
    await apex_db.refresh(row)
    follow = " We'll follow up by email." if row.submitter_email and found.source == "fallback" else ""
    return {"inquiry_id": row.inquiry_id, "message": "Thanks — your question is saved." + follow, "answer": found.text,
            "links": found.links, "confidence": found.confidence, "source": found.source}


class AnswerIn(BaseModel):
    answer: str = Field(min_length=5, max_length=4000)
    is_reusable: bool = True
    status: Literal["answered", "closed"] = "answered"


def _out(r: AiInquiry) -> dict:
    return {
        "inquiry_id": r.inquiry_id, "question": r.question, "context_url": r.context_url, "submitter_name": r.submitter_name,
        "submitter_email": r.submitter_email, "language": r.language, "status": r.status, "answer": r.answer,
        "auto_answer": r.auto_answer, "answer_source": r.answer_source, "confidence": r.confidence, "topic": r.topic,
        "is_reusable": r.is_reusable, "answered_by": r.answered_by_name_cached,
        "created_at": r.created_at.isoformat() if r.created_at else None,
        "answered_at": r.answered_at.isoformat() if r.answered_at else None,
    }


@admin_router.get("")
async def list_ai_inquiries(apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(require_privilege("inbox_manage")),
                            status: str | None = Query(None, max_length=20), page: int = Query(1, ge=1), size: int = Query(30, ge=1, le=100)):
    filters = [AiInquiry.status == status] if status else []
    stmt, count_stmt = select(AiInquiry), select(func.count(AiInquiry.inquiry_id))
    if filters:
        stmt, count_stmt = stmt.where(and_(*filters)), count_stmt.where(and_(*filters))
    total = (await apex_db.execute(count_stmt)).scalar_one()
    rows = (await apex_db.execute(stmt.order_by(AiInquiry.created_at.desc()).offset((page - 1) * size).limit(size))).scalars().all()
    return {"items": [_out(r) for r in rows], "total": total, "page": page, "size": size,
            "pages": (total + size - 1) // size if total else 0}


@admin_router.get("/stats")
async def ai_stats(apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(require_privilege("inbox_manage"))):
    rows = (await apex_db.execute(select(AiInquiry.answer_source, func.count()).group_by(AiInquiry.answer_source))).all()
    topics = (await apex_db.execute(select(AiInquiry.topic, func.count()).where(AiInquiry.topic.is_not(None))
                                    .group_by(AiInquiry.topic).order_by(func.count().desc()).limit(10))).all()
    reusable = (await apex_db.execute(select(func.count()).where(AiInquiry.is_reusable.is_(True)))).scalar_one()
    return {"by_source": {k or "unanswered": v for k, v in rows}, "top_topics": [{"topic": t, "count": c} for t, c in topics],
            "reusable_answers": reusable}


@admin_router.put("/{inquiry_id}/answer")
async def answer_inquiry(inquiry_id: int, body: AnswerIn, apex_db: AsyncSession = Depends(get_apex_db),
                         actor: Account = Depends(require_privilege("inbox_manage"))):
    r = await apex_db.get(AiInquiry, inquiry_id)
    if r is None:
        raise HTTPException(status_code=404, detail="Question not found")
    r.answer, r.is_reusable, r.status = body.answer.strip(), body.is_reusable, body.status
    r.answered_at, r.answered_by_user_id, r.answered_by_name_cached = datetime.now(timezone.utc), actor.user_id, actor.full_name
    await apex_db.commit()
    await apex_db.refresh(r)
    return _out(r)
