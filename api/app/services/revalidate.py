import asyncio

import httpx

from app.core.config import settings
from app.core.logging import log

WRITE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})

TAGS_BY_PREFIX: tuple[tuple[str, tuple[str, ...]], ...] = (
    ("/api/v1/content/articles", ("posts",)),
    ("/api/v1/content/events", ("events",)),
    ("/api/v1/content/event-series", ("events",)),
    ("/api/v1/content/banners", ("banners",)),
    ("/api/v1/content/partners", ("partners",)),
    ("/api/v1/content/galleries", ("galleries",)),
    ("/api/v1/content/newsletters", ("newsletters",)),
    ("/api/v1/content/announcements", ("announcement",)),
    ("/api/v1/content/clusters", ("clusters",)),
    ("/api/v1/content/cluster-pages", ("clusters",)),
    ("/api/v1/content/trade-missions", ("trade-missions",)),
    ("/api/v1/content/stories", ("stories",)),
    ("/api/v1/content/posters", ("posters",)),
    ("/api/v1/content/highlights", ("highlights",)),
    ("/api/v1/admin/inbox", ("testimonials", "stories")),
    ("/api/v1/me/business-card", ("staff-cards",)),
    ("/api/v1/admin/connect", ("connect-profiles", "connect-venues", "connect-sectors")),
    ("/api/v1/staff", ("leadership",)),
    ("/api/v1/profile", ("leadership",)),
)

_pending: set[asyncio.Task] = set()


def tags_for(method: str, path: str, status: int) -> tuple[str, ...]:
    if method not in WRITE_METHODS or status >= 400:
        return ()
    for prefix, tags in TAGS_BY_PREFIX:
        if path == prefix or path.startswith(prefix + "/"):
            return tags
    return ()


async def revalidate_public(*, tags: tuple[str, ...] = (), paths: tuple[str, ...] = ()) -> bool:
    # GUIDE-029: on the laptop the public site runs on :3001; refresh it at once too (edits showed only after 2 min)
    url = settings.PUBLIC_REVALIDATE_URL or ("http://127.0.0.1:3001/api/revalidate" if settings.APP_ENV not in ("production", "test") else "")
    if not settings.REVALIDATE_SECRET or not url or not (tags or paths):
        return False
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.post(
                url,
                headers={"x-revalidate-secret": settings.REVALIDATE_SECRET},
                json={"tags": list(tags), "paths": list(paths)},
            )
        if r.status_code >= 400:
            log.warning("revalidate.rejected", status=r.status_code, tags=tags)
            return False
        return True
    except httpx.HTTPError as e:
        log.warning("revalidate.failed", error=str(e), tags=tags)
        return False


def schedule_revalidate(tags: tuple[str, ...]) -> None:
    if not tags:
        return
    task = asyncio.create_task(revalidate_public(tags=tags))
    _pending.add(task)
    task.add_done_callback(_pending.discard)
