"""The assistant's memory (table ai_knowledge, migration apex/050).

* rebuild(): copies the site's public content into memory: published, public, ai_indexable articles, events and
  newsletters, and active clusters. Plain text only (pictures are left for later: see kind/url, ready for it).
  Runs from the dashboard ("Update AI memory"), from tools/ai_refresh.py (daily timer) and is safe to run any time:
  rows are upserted by source_key and rows whose source disappeared are removed. Staff answers are never touched.
* search(): PostgreSQL full-text search over title + questions (weight A) and body (weight C), any word may match,
  ranked; staff answers rank above copied content.
* suggest(): what people may want to ask, for autocomplete while typing.
"""

import re
from dataclasses import dataclass

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

_MD = re.compile(r"!\[[^\]]*\]\([^)]*\)|\[([^\]]+)\]\([^)]*\)|[#>*_`~|]+")
_WS = re.compile(r"\s+")


def plain(md: str | None, limit: int = 6000) -> str:
    """Markdown/HTML to plain text (links keep their words, images and markup go)."""
    t = re.sub(r"<[^>]+>", " ", md or "")
    t = _MD.sub(lambda m: m.group(1) or " ", t)
    return _WS.sub(" ", t).strip()[:limit]


SOURCES = {
    "article": """SELECT 'article:' || article_id AS key, title_en AS title,
                         coalesce(excerpt_en, '') || ' ' || coalesce(body_en, '') AS body, '/publications/' || slug AS url
                  FROM articles WHERE status = 'published' AND coalesce(is_public_visible, true)
                    AND coalesce(ai_indexable, true) AND title_en IS NOT NULL""",
    "event": """SELECT 'event:' || event_id AS key, title_en AS title,
                       concat_ws(' ', subtitle_en,
                         'Date: ' || to_char(coalesce(start_at, starts_at) AT TIME ZONE 'Africa/Kigali',
                                             CASE WHEN date_tbc AND psf_event_end(starts_at, ends_at, metadata) >= now() THEN 'FMMonth YYYY' ELSE 'FMDD FMMonth YYYY' END),
                         'Venue: ' || coalesce(venue, location_name), description_en, body_en) AS body,
                       '/events/' || slug AS url
                FROM events WHERE status = 'published' AND coalesce(is_publicly_visible, is_public_visible, true)
                  AND coalesce(ai_indexable, true) AND title_en IS NOT NULL""",
    "cluster": """SELECT 'cluster:' || cluster_id AS key, name_en AS title,
                         concat_ws(' ', tagline_en, description_en, content_en) AS body, '/clusters/' || slug AS url
                  FROM clusters WHERE status = 'active'""",
    "newsletter": """SELECT 'newsletter:' || newsletter_id AS key, title_en AS title,
                            concat_ws(' ', description_en, 'Published ' || to_char(publication_month, 'FMMonth YYYY')) AS body,
                            '/newsletters' AS url
                     FROM newsletters WHERE status = 'published' AND coalesce(is_public_visible, true)
                       AND coalesce(ai_indexable, true)""",
}


async def rebuild(db: AsyncSession) -> dict:
    counts, keep = {}, []
    for kind, sql in SOURCES.items():
        rows = (await db.execute(text(sql))).mappings().all()
        counts[kind] = len(rows)
        for r in rows:
            body = plain(r["body"]) or r["title"]
            keep.append(r["key"])
            await db.execute(text("""
                INSERT INTO ai_knowledge (kind, source_key, title, body, url, updated_by_name, updated_at)
                VALUES (:kind, :key, :title, :body, :url, 'site content', now())
                ON CONFLICT (source_key) WHERE source_key IS NOT NULL DO UPDATE
                  SET title = EXCLUDED.title, body = EXCLUDED.body, url = EXCLUDED.url, is_active = TRUE, updated_at = now()
                  WHERE ai_knowledge.title IS DISTINCT FROM EXCLUDED.title OR ai_knowledge.body IS DISTINCT FROM EXCLUDED.body
                     OR ai_knowledge.url IS DISTINCT FROM EXCLUDED.url OR NOT ai_knowledge.is_active
            """), {"kind": kind, "key": r["key"], "title": r["title"][:300], "body": body, "url": r["url"]})
    removed = (await db.execute(text(
        "DELETE FROM ai_knowledge WHERE source_key IS NOT NULL AND NOT (source_key = ANY(:keep))"), {"keep": keep})).rowcount
    await db.commit()
    return {"copied": counts, "removed": removed or 0}


@dataclass
class Hit:
    knowledge_id: int
    kind: str
    title: str
    body: str
    url: str | None
    rank: float


async def search(db: AsyncSession, words: list[str], limit: int = 5, kinds: tuple[str, ...] | None = None) -> list[Hit]:
    words = [w for w in words if re.fullmatch(r"[a-z0-9]+", w)][:24]
    if not words:
        return []
    query = " | ".join(f"{w}:*" if len(w) >= 4 else w for w in words)
    kind_sql = "AND kind = ANY(:kinds)" if kinds else ""
    rows = (await db.execute(text(f"""
        SELECT knowledge_id, kind, title, body, url,
               ts_rank_cd(search, q, 1) * CASE WHEN kind = 'answer' THEN 2.0 ELSE 1.0 END AS rank
        FROM ai_knowledge, to_tsquery('simple', :q) q
        WHERE is_active AND search @@ q {kind_sql}
        ORDER BY rank DESC, updated_at DESC LIMIT :limit
    """), {"q": query, "limit": limit, "kinds": list(kinds or [])})).mappings().all()
    return [Hit(**r) for r in rows]


async def suggest(db: AsyncSession, prefix_words: list[str], limit: int = 6) -> list[str]:
    """Questions staff wrote (each line of 'questions'), then titles, that match what is typed so far."""
    hits = await search(db, prefix_words, limit=12)
    out: list[str] = []
    for h in hits:
        if h.kind == "answer":
            qs = (await db.execute(text("SELECT questions FROM ai_knowledge WHERE knowledge_id = :i"),
                                   {"i": h.knowledge_id})).scalar_one_or_none() or ""
            out += [q.strip() for q in qs.splitlines() if q.strip()][:2]
        else:
            out.append(h.title)
    seen, uniq = set(), []
    for s in out:
        if s.lower() not in seen:
            seen.add(s.lower())
            uniq.append(s)
    return uniq[:limit]


async def stats(db: AsyncSession) -> dict:
    rows = (await db.execute(text("SELECT kind, count(*), max(updated_at) FROM ai_knowledge WHERE is_active GROUP BY kind"))).all()
    return {"by_kind": {k: c for k, c, _ in rows},
            "last_update": max((t for _, _, t in rows if t), default=None)}
