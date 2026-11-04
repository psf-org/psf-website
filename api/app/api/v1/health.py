from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.db.engines import accounts_engine, apex_engine, ping

router = APIRouter(tags=["health"])


@router.get("/health")
async def health():
    return {"status": "ok", "service": "psf-api", "version": settings.APP_VERSION}


@router.get("/health/db")
async def health_db():
    accounts, apex = await ping(accounts_engine), await ping(apex_engine)
    ok = accounts and apex
    body = {
        "status": "ok" if ok else "degraded",
        "db": "reachable" if accounts else "unreachable",
        "apex": "reachable" if apex else "unreachable",
        "value": 1 if ok else 0,
    }
    return JSONResponse(status_code=200 if ok else 503, content=body)
