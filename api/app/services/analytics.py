import hashlib
import re
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import PageView


# -------------------------------------------------------------
# User-agent classification (no external lib)
# -------------------------------------------------------------

_MOBILE_RE = re.compile(r"(Mobile|iPhone|Android.*Mobile|IEMobile|Opera Mini)", re.I)
_TABLET_RE = re.compile(r"(iPad|Android(?!.*Mobile)|Tablet|Kindle)", re.I)
_BOT_RE = re.compile(
    r"(bot|crawler|spider|preview|scraper|curl|wget|python-requests|httpie|monitor|axios|fetch|headless)",
    re.I,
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
        return host[:200] if host else None
    except Exception:
        return None


def hash_session_id(session_id: str) -> str:
    """SHA-256 — never store raw session IDs."""
    return hashlib.sha256(session_id.encode("utf-8")).hexdigest()


# -------------------------------------------------------------
# Track a page view (called from the public beacon endpoint)
# -------------------------------------------------------------


async def track_view(
    db: AsyncSession,
    *,
    path: str,
    session_id: str,
    referrer: str | None,
    language: str | None,
    user_agent: str | None,
    country_code: str | None,
) -> None:
    """Record a page view. Dedupes the same session hitting the same path within 30s."""
    sid_hash = hash_session_id(session_id)

    cutoff = datetime.now(timezone.utc) - timedelta(seconds=30)
    recent = (
        await db.execute(
            select(PageView.view_id)
            .where(
                PageView.session_id_hash == sid_hash,
                PageView.path == path,
                PageView.viewed_at >= cutoff,
            )
            .limit(1)
        )
    ).scalar_one_or_none()

    if recent is not None:
        return  # deduped

    view = PageView(
        path=path[:500],
        session_id_hash=sid_hash,
        referrer_host=extract_referrer_host(referrer),
        country_code=country_code[:2].upper() if country_code else None,
        user_agent_class=classify_user_agent(user_agent),
        language=language,
        viewed_at=datetime.now(timezone.utc),
    )
    db.add(view)
    await db.commit()


# -------------------------------------------------------------
# Aggregation for admin dashboard
# -------------------------------------------------------------


async def build_report(
    db: AsyncSession,
    *,
    days: int = 30,
    top_n: int = 20,
) -> dict:
    """
    Build the analytics report. Excludes bot traffic from all metrics.
    """
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)
    base = (PageView.viewed_at >= start) & (PageView.user_agent_class != "bot")

    total = (
        await db.execute(select(func.count(PageView.view_id)).where(base))
    ).scalar_one()

    uniq = (
        await db.execute(
            select(func.count(func.distinct(PageView.session_id_hash))).where(base)
        )
    ).scalar_one()

    top_rows = (
        await db.execute(
            select(PageView.path, func.count(PageView.view_id).label("c"))
            .where(base)
            .group_by(PageView.path)
            .order_by(func.count(PageView.view_id).desc())
            .limit(top_n)
        )
    ).all()

    daily_rows = (
        await db.execute(
            select(
                func.to_char(PageView.viewed_at, "YYYY-MM-DD").label("d"),
                func.count(PageView.view_id).label("c"),
            )
            .where(base)
            .group_by("d")
            .order_by("d")
        )
    ).all()

    country_rows = (
        await db.execute(
            select(PageView.country_code, func.count(PageView.view_id).label("c"))
            .where(base & (PageView.country_code.is_not(None)))
            .group_by(PageView.country_code)
            .order_by(func.count(PageView.view_id).desc())
            .limit(15)
        )
    ).all()

    device_rows = (
        await db.execute(
            select(PageView.user_agent_class, func.count(PageView.view_id).label("c"))
            .where(base)
            .group_by(PageView.user_agent_class)
            .order_by(func.count(PageView.view_id).desc())
        )
    ).all()

    return {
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
    }
