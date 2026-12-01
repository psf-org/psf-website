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


# ---------------------------------------------------------------------------------------------------------------
# Assistant memory (GUIDE-022): staff answers (per cluster or for all), "Update AI memory" from site content,
# a test box, and suggestions while visitors type. Table ai_knowledge (apex migration 050).
# ---------------------------------------------------------------------------------------------------------------
from sqlalchemy import text  # noqa: E402

from app.core.config import settings  # noqa: E402
from app.modules.assistant import memory  # noqa: E402
from app.modules.assistant.engine import understand  # noqa: E402
from app.modules.rbac.dependencies import require_any_privilege  # noqa: E402

memory_router = APIRouter(prefix="/admin/ai-knowledge", tags=["admin-ai"])
MEMORY_STAFF = Depends(require_any_privilege("ai_knowledge_manage", "inbox_manage"))


class KnowledgeIn(BaseModel):
    title: str = Field(min_length=3, max_length=300)
    questions: str = Field("", max_length=4000)
    body: str = Field(min_length=5, max_length=6000)
    url: str | None = Field(None, max_length=500)
    cluster_id: int | None = None
    language: Literal["en", "fr", "rw"] = "en"
    is_active: bool = True


def _k(r) -> dict:
    d = dict(r)
    for k in ("created_at", "updated_at"):
        if d.get(k):
            d[k] = d[k].isoformat()
    return d


_COLS = ("knowledge_id, kind, title, questions, body, url, cluster_id, language, is_active, updated_by_name, "
         "created_at, updated_at")


@memory_router.get("")
async def list_memory(apex_db: AsyncSession = Depends(get_apex_db), _: Account = MEMORY_STAFF,
                      kind: Literal["answer", "content", "all"] = "answer", q: str | None = Query(None, max_length=200),
                      cluster_id: int | None = None, page: int = Query(1, ge=1), size: int = Query(25, ge=1, le=100)):
    where, params = ["TRUE"], {"limit": size, "offset": (page - 1) * size}
    if kind == "answer":
        where.append("kind = 'answer'")
    elif kind == "content":
        where.append("kind <> 'answer'")
    if cluster_id:
        where.append("cluster_id = :cid")
        params["cid"] = cluster_id
    if q and q.strip():
        where.append("(title ILIKE :like OR questions ILIKE :like OR body ILIKE :like)")
        params["like"] = f"%{q.strip()}%"
    w = " AND ".join(where)
    total = (await apex_db.execute(text(f"SELECT count(*) FROM ai_knowledge WHERE {w}"), params)).scalar_one()
    rows = (await apex_db.execute(text(f"SELECT {_COLS} FROM ai_knowledge WHERE {w} "
                                       "ORDER BY kind = 'answer' DESC, updated_at DESC LIMIT :limit OFFSET :offset"), params)).mappings().all()
    return {"items": [_k(r) for r in rows], "total": total, "page": page, "size": size,
            "pages": (total + size - 1) // size if total else 0}


@memory_router.get("/stats")
async def memory_stats(apex_db: AsyncSession = Depends(get_apex_db), _: Account = MEMORY_STAFF):
    s = await memory.stats(apex_db)
    if s["last_update"]:
        s["last_update"] = s["last_update"].isoformat()
    s["provider"] = settings.AI_PROVIDER
    return s


@memory_router.post("", status_code=201)
async def create_memory(body: KnowledgeIn, apex_db: AsyncSession = Depends(get_apex_db), actor: Account = MEMORY_STAFF):
    row = (await apex_db.execute(text(f"""
        INSERT INTO ai_knowledge (kind, title, questions, body, url, cluster_id, language, is_active, updated_by_user_id, updated_by_name)
        VALUES ('answer', :title, :questions, :body, :url, :cluster_id, :language, :is_active, :uid, :uname)
        RETURNING {_COLS}"""), {**body.model_dump(), "uid": actor.user_id, "uname": actor.full_name})).mappings().one()
    await apex_db.commit()
    return _k(row)


@memory_router.put("/{knowledge_id}")
async def update_memory(knowledge_id: int, body: KnowledgeIn, apex_db: AsyncSession = Depends(get_apex_db),
                        actor: Account = MEMORY_STAFF):
    kind = (await apex_db.execute(text("SELECT kind FROM ai_knowledge WHERE knowledge_id = :i"), {"i": knowledge_id})).scalar_one_or_none()
    if kind is None:
        raise HTTPException(status_code=404, detail="Not found")
    if kind != "answer":   # copied site content: only switch it on/off (its text comes from the site)
        sql, params = "UPDATE ai_knowledge SET is_active = :a, updated_at = now() WHERE knowledge_id = :i", {"a": body.is_active, "i": knowledge_id}
    else:
        sql = """UPDATE ai_knowledge SET title = :title, questions = :questions, body = :body, url = :url, cluster_id = :cluster_id,
                 language = :language, is_active = :is_active, updated_by_user_id = :uid, updated_by_name = :uname, updated_at = now()
                 WHERE knowledge_id = :i"""
        params = {**body.model_dump(), "uid": actor.user_id, "uname": actor.full_name, "i": knowledge_id}
    await apex_db.execute(text(sql), params)
    await apex_db.commit()
    row = (await apex_db.execute(text(f"SELECT {_COLS} FROM ai_knowledge WHERE knowledge_id = :i"), {"i": knowledge_id})).mappings().one()
    return _k(row)


@memory_router.delete("/{knowledge_id}", status_code=204)
async def delete_memory(knowledge_id: int, apex_db: AsyncSession = Depends(get_apex_db), _: Account = MEMORY_STAFF):
    n = (await apex_db.execute(text("DELETE FROM ai_knowledge WHERE knowledge_id = :i AND kind = 'answer'"), {"i": knowledge_id})).rowcount
    if not n:
        raise HTTPException(status_code=404, detail="Not found (site content is switched off, not deleted)")
    await apex_db.commit()


@memory_router.post("/rebuild")
async def rebuild_memory(apex_db: AsyncSession = Depends(get_apex_db), _: Account = MEMORY_STAFF):
    return await memory.rebuild(apex_db)


class TryIn(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    language: Literal["en", "fr", "rw"] = "en"


@memory_router.post("/try")
async def try_answer(body: TryIn, apex_db: AsyncSession = Depends(get_apex_db), _: Account = MEMORY_STAFF):
    a = await find_answer(apex_db, body.question, body.language)
    return {"answer": a.text, "links": a.links, "source": a.source, "confidence": a.confidence, "topic": a.topic,
            "understood": sorted(understand(body.question))}


@public_router.get("/suggest")
async def suggest(q: str = Query("", max_length=120), apex_db: AsyncSession = Depends(get_apex_db)):
    """Questions to offer while a visitor types (after 3 letters)."""
    words = sorted(w for w in understand(q) if len(w) >= 3)
    if len(q.strip()) < 3 or not words:
        return {"items": []}
    return {"items": await memory.suggest(apex_db, words)}
