import hashlib
import re
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.story import SuccessStory
from app.models import Article, PageView

_MOBILE_RE = re.compile(r"(Mobile|iPhone|Android.*Mobile|IEMobile|Opera Mini)", re.I)
_TABLET_RE = re.compile(r"(iPad|Android(?!.*Mobile)|Tablet|Kindle)", re.I)
_BOT_RE = re.compile(
    r"(bot|crawl|spider|slurp|preview|scraper|curl|wget|python|httpx|requests|go-http|java/|okhttp|"
    r"monitor|uptime|axios|headless|lighthouse|pagespeed|facebookexternalhit|whatsapp|telegram)",
    re.I,
)
_IGNORED_PREFIXES = ("/api/", "/_next/", "/uploads/", "/go/")
_SLUG = r"([a-z0-9][a-z0-9-]{0,199})"


@dataclass(frozen=True)
class ContentCounter:
    pattern: re.Pattern
    model: type
    slug_column: str
    counter_column: str
    filters: tuple


CONTENT_COUNTERS: tuple[ContentCounter, ...] = (
    ContentCounter(re.compile(rf"^/publications/{_SLUG}$"), Article, "slug", "view_count",
                   (Article.status == "published", Article.is_public_visible.is_(True))),
    ContentCounter(re.compile(rf"^/stories/{_SLUG}$"), SuccessStory, "slug", "view_count",
                   (SuccessStory.status == "published",)),
)


def classify_user_agent(ua: str | None) -> str:
    if not ua:
        return "unknown"
    if _BOT_RE.search(ua):
        return "bot"
    if _MOBILE_RE.search(ua):
        return "mobile"
    if _TABLET_RE.search(ua):
        return "tablet"
    return "desktop"


def extract_referrer_host(referrer: str | None) -> str | None:
    if not referrer:
        return None
    try:
        host = urlparse(referrer).hostname
    except ValueError:
        return None
    return host[:200] if host else None


def normalize_path(raw: str) -> str | None:
    path = (raw or "").split("?", 1)[0].split("#", 1)[0].strip()
    if not path.startswith("/") or "//" in path or len(path) > 500:
        return None
    if path != "/":
        path = path.rstrip("/")
    if path.startswith(_IGNORED_PREFIXES) or path in ("/api", "/_next"):
        return None
    return path.lower()


def visitor_hash(ip: str | None, user_agent: str | None, *, day: str | None = None) -> str:
    day = day or datetime.now(timezone.utc).strftime("%Y-%m-%d")
    raw = f"{settings.SECRET_KEY}|{day}|{ip or '-'}|{user_agent or '-'}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


async def _bump_content(db: AsyncSession, path: str) -> None:
    for c in CONTENT_COUNTERS:
        m = c.pattern.match(path)
        if not m:
            continue
        col = getattr(c.model, c.counter_column)
        await db.execute(
            update(c.model)
            .where(getattr(c.model, c.slug_column) == m.group(1), *c.filters)
            .values({c.counter_column: col + 1})
        )
        return


async def track_view(
    db: AsyncSession,
    *,
    path: str,
    referrer: str | None,
    language: str | None,
    user_agent: str | None,
    ip: str | None,
    country_code: str | None,
) -> bool:
    clean = normalize_path(path)
    ua_class = classify_user_agent(user_agent)
    if clean is None or ua_class == "bot":
        return False

    vid = visitor_hash(ip, user_agent)
    now = datetime.now(timezone.utc)
    seen = (
        await db.execute(
            select(PageView.view_id)
            .where(
                PageView.session_id_hash == vid,
                PageView.path == clean,
                PageView.viewed_at >= now - timedelta(minutes=settings.VIEW_DEDUP_MINUTES),
            )
            .limit(1)
        )
    ).scalar_one_or_none()
    if seen is not None:
        return False

    db.add(PageView(
        path=clean,
        session_id_hash=vid,
        referrer_host=extract_referrer_host(referrer),
        country_code=country_code[:2].upper() if country_code and len(country_code) >= 2 else None,
        user_agent_class=ua_class,
        language=language,
        viewed_at=now,
    ))
    await _bump_content(db, clean)
    await db.commit()
    return True


async def build_report(db: AsyncSession, *, days: int = 30, top_n: int = 20) -> dict:
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)
    base = (PageView.viewed_at >= start) & (PageView.user_agent_class != "bot")
    count = func.count(PageView.view_id)

    total = (await db.execute(select(count).where(base))).scalar_one()
    uniq = (await db.execute(select(func.count(func.distinct(PageView.session_id_hash))).where(base))).scalar_one()
    top_rows = (await db.execute(
        select(PageView.path, count).where(base).group_by(PageView.path).order_by(count.desc()).limit(top_n)
    )).all()
    day = func.to_char(func.timezone("Africa/Kigali", PageView.viewed_at), "YYYY-MM-DD")
    daily_rows = (await db.execute(select(day.label("d"), count).where(base).group_by("d").order_by("d"))).all()
    country_rows = (await db.execute(
        select(PageView.country_code, count).where(base & PageView.country_code.is_not(None))
        .group_by(PageView.country_code).order_by(count.desc()).limit(15)
    )).all()
    device_rows = (await db.execute(
        select(PageView.user_agent_class, count).where(base).group_by(PageView.user_agent_class).order_by(count.desc())
    )).all()
    referrer_rows = (await db.execute(
        select(PageView.referrer_host, count).where(base & PageView.referrer_host.is_not(None))
        .group_by(PageView.referrer_host).order_by(count.desc()).limit(10)
    )).all()

    # Articles: views and distinct readers in the period, plus the all-time counter kept on the article
    slug = func.substring(PageView.path, r"^/publications/([a-z0-9-]+)$")
    art_rows = (await db.execute(
        select(slug.label("slug"), count.label("views"), func.count(func.distinct(PageView.session_id_hash)).label("readers"))
        .where(base & PageView.path.like("/publications/%")).group_by("slug").order_by(count.desc()).limit(top_n)
    )).all()
    meta = {}
    slugs = [r.slug for r in art_rows if r.slug]
    if slugs:
        meta = {a.slug: a for a in (await db.execute(
            select(Article.slug, Article.title_en, Article.view_count, Article.published_at).where(Article.slug.in_(slugs))
        )).all()}
    top_articles = [{"slug": r.slug, "title": meta[r.slug].title_en, "views": int(r.views), "readers": int(r.readers),
                     "total_views": int(meta[r.slug].view_count or 0),
                     "published_at": meta[r.slug].published_at.isoformat() if meta[r.slug].published_at else None}
                    for r in art_rows if r.slug in meta]
    # Sections: first part of the path (/, publications, events, leadership …)
    section = func.coalesce(func.nullif(func.split_part(PageView.path, "/", 2), ""), "home")
    section_rows = (await db.execute(
        select(section.label("s"), count).where(base).group_by("s").order_by(count.desc()).limit(12)
    )).all()

    return {
        "top_articles": top_articles,
        "sections": [{"section": r[0], "views": int(r[1])} for r in section_rows],
        "overview": {
            "total_views": int(total or 0),
            "unique_sessions": int(uniq or 0),
            "period_label": f"Last {days} days",
            "period_start": start.isoformat(),
            "period_end": end.isoformat(),
        },
        "top_pages": [{"path": r[0], "views": int(r[1])} for r in top_rows],
        "daily": [{"date": r[0], "views": int(r[1])} for r in daily_rows],
        "countries": [{"country_code": r[0], "views": int(r[1])} for r in country_rows],
        "devices": [{"ua_class": r[0], "views": int(r[1])} for r in device_rows],
        "referrers": [{"host": r[0], "views": int(r[1])} for r in referrer_rows],
    }
