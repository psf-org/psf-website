"""Answer engine: built-in knowledge + answers PSF staff approved for reuse, scored by keyword and token overlap.
A remote provider (ai.psf.org.rw) can replace it later by setting AI_PROVIDER=remote and AI_ENGINE_URL."""

import re
import unicodedata
from dataclasses import dataclass

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import AiInquiry
from app.modules.assistant.knowledge import ENTRIES, FALLBACK

STOP = set("""a an the is are was be to of for in on at and or how what where when who which can do does i my me we you your our
it this that with from about please tell want need get le la les de des du un une et ou est sont pour comment quoi ou quand qui
je mon ma vous votre nous avec sur dans par ese ni na mu ku kuri ya za wa cya ibi iki ndashaka nshaka gute he ryari""".split())
_transport: httpx.AsyncBaseTransport | None = None


def norm(text: str) -> str:
    t = unicodedata.normalize("NFKD", text.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9+\- ]+", " ", t)


def tokens(text: str) -> set[str]:
    out = set()
    for w in norm(text).split():
        if w in STOP or len(w) < 2:
            continue
        out.add(w[:-1] if len(w) > 4 and w.endswith("s") else w)
    return out


@dataclass
class Answer:
    text: str
    links: list[dict]
    confidence: float
    source: str
    topic: str | None = None


def _builtin(question: str, lang: str) -> Answer | None:
    q, qt = f" {norm(question)} ", tokens(question)
    best, best_score = None, 0.0
    for e in ENTRIES:
        score = 0.0
        for k in e.keywords:
            nk = norm(k).strip()
            if " " in nk:
                if f" {nk} " in q:
                    score += 2.5
            elif nk in qt or (len(nk) > 4 and nk.rstrip("s") in qt):
                score += 1.0
        if score > best_score:
            best, best_score = e, score
    if not best or best_score < 1.0:
        return None
    if best.key == "greeting" and len(qt) > 3:
        return None
    lang = lang if lang in best.answer else "en"
    return Answer(best.answer[lang], [{"label": label, "href": href} for label, href in best.links],
                  round(min(1.0, 0.45 + 0.18 * best_score), 2), "builtin", best.key)


async def _learned(db: AsyncSession, question: str) -> Answer | None:
    qt = tokens(question)
    if len(qt) < 2:
        return None
    rows = (await db.execute(select(AiInquiry.question, AiInquiry.answer).where(
        AiInquiry.is_reusable.is_(True), AiInquiry.answer.is_not(None)).order_by(AiInquiry.answered_at.desc()).limit(500))).all()
    best, best_sim = None, 0.0
    for q, a in rows:
        t = tokens(q)
        if not t:
            continue
        sim = len(qt & t) / len(qt | t)
        if sim > best_sim:
            best, best_sim = a, sim
    if best and best_sim >= 0.5:
        return Answer(best, [], round(best_sim, 2), "learned")
    return None


async def _remote(question: str, lang: str) -> Answer | None:
    if settings.AI_PROVIDER != "remote" or not settings.AI_ENGINE_URL:
        return None
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(8.0), transport=_transport) as c:
            r = await c.post(settings.AI_ENGINE_URL, json={"question": question, "language": lang},
                             headers={"X-PSF-Api-Key": settings.AI_ENGINE_KEY.get_secret_value() if settings.AI_ENGINE_KEY else ""})
        if r.status_code != 200:
            return None
        d = r.json()
        if not d.get("answer"):
            return None
        return Answer(str(d["answer"])[:4000], d.get("links") or [], float(d.get("confidence") or 0.6), "remote")
    except (httpx.HTTPError, ValueError):
        return None


async def answer(db: AsyncSession, question: str, lang: str = "en") -> Answer:
    lang = lang if lang in ("en", "fr", "rw") else "en"
    for found in (await _remote(question, lang), await _learned(db, question), _builtin(question, lang)):
        if found:
            return found
    return Answer(FALLBACK[lang], [{"label": "Contact PSF", "href": "/contact"}], 0.0, "fallback")
