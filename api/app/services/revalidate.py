import httpx
from app.core.config import settings


async def revalidate_public(paths: list[str]) -> None:
    """Tell the public site (web-apex) to regenerate given paths now."""
    secret = getattr(settings, "REVALIDATE_SECRET", None)
    url = getattr(settings, "PUBLIC_REVALIDATE_URL", None)
    if not secret or not url:
        return  # not configured — pages still refresh on their timed interval
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            await client.post(
                url,
                headers={"x-revalidate-secret": secret},
                json={"paths": paths},
            )
    except Exception:
        # Never let a revalidate failure break the content save
        return
