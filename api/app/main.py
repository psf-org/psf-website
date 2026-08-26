from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.logging import configure_logging, log
from app.api.v1.health import router as health_router
from app.api.v1.auth import router as auth_router
from app.api.v1.admin import router as admin_router
from app.api.v1.staff import router as staff_router
from app.api.v1.reference import router_dept, router_pos
from app.api.v1.audit import router as audit_router
from app.api.v1.articles import router as content_router
from app.api.v1.newsletters import router as newsletters_router
from app.api.v1.events import (
    router as events_router,
    public_router as events_inline_public_router,
)
from app.api.v1.analytics import (
    router as analytics_router,
    public_router as analytics_public_router,
)
from app.api.v1.trade_missions import (
    admin_router as tm_admin,
    public_router as tm_public,
)

from app.api.v1.galleries import router as galleries_router
from app.api.v1.partners import router as partners_router
from app.api.v1.sms import router as sms_router
from app.api.v1.admin_roles import router as admin_roles_router
from app.api.v1.inbox import public_router as inbox_public_router
from app.api.v1.inbox import admin_router as inbox_admin_router
from app.api.v1.announcements import public_router as announcements_public_router
from app.api.v1.announcements import admin_router as announcements_admin_router
from app.api.v1.clusters import public_router as clusters_public_router
from app.api.v1.clusters import admin_router as clusters_admin_router
from app.api.v1.public_extras import router as public_extras_router
from app.api.v1.public_homepage import router as public_homepage_router
from app.api.v1.banners import (
    router as banners_router,
    public_router as banners_public_router,
)

from pathlib import Path
from fastapi.staticfiles import StaticFiles
from app.api.v1.profile import router as profile_router
from app.api.v1.dashboard import router as dashboard_router

from app.api.v1.ai_inquiry import (
    public_router as ai_public_router,
    admin_router as ai_admin_router,
)

from app.api.v1.events_public import router as events_public_router
from app.api.v1.galleries_public import router as galleries_public_router
from app.api.v1.leadership_public import router as leadership_public_router
from app.api.v1.lookups import router as lookups_router

from app.api.v1.business_connect_public import router as bc_public_router
from app.api.v1.business_connect_admin import router as bc_admin_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging(debug=settings.DEBUG)
    log.info(
        "api.startup",
        env=settings.APP_ENV,
        version=settings.APP_VERSION,
        cors_origins=settings.CORS_ORIGINS,
    )
    yield
    log.info("api.shutdown")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)


# Origins that may call the API from a browser.
_DEV_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:3001",
    "http://127.0.0.1:3001",
]
_PROD_ORIGINS = [
    "https://psf.org.rw",
    "https://www.psf.org.rw",
    "https://accounts.psf.org.rw",
]

_configured = list(getattr(settings, "CORS_ORIGINS", []) or [])
CORS_ALLOW_ORIGINS = sorted(
    {
        o.strip().rstrip("/")
        for o in (_configured + _DEV_ORIGINS + _PROD_ORIGINS)
        if o and o.strip()
    }
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ALLOW_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["*"],
    max_age=600,
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    log.error(
        "api.unhandled_exception",
        path=request.url.path,
        method=request.method,
        exc_type=type(exc).__name__,
        error=str(exc),
    )
    return JSONResponse(
        status_code=500,
        content={"detail": f"Internal error: {type(exc).__name__}: {str(exc)}"},
    )


app.include_router(health_router, prefix="/api/v1")
app.include_router(auth_router, prefix="/api/v1")
app.include_router(admin_router, prefix="/api/v1")
app.include_router(dashboard_router, prefix="/api/v1")
app.include_router(profile_router, prefix="/api/v1")
app.include_router(staff_router, prefix="/api/v1")
app.include_router(router_dept, prefix="/api/v1")
app.include_router(router_pos, prefix="/api/v1")
app.include_router(audit_router, prefix="/api/v1")
app.include_router(content_router, prefix="/api/v1")
app.include_router(newsletters_router, prefix="/api/v1")
app.include_router(banners_router, prefix="/api/v1")
app.include_router(banners_public_router, prefix="/api/v1")
app.include_router(events_router, prefix="/api/v1")

app.include_router(galleries_router, prefix="/api/v1")
app.include_router(partners_router, prefix="/api/v1")
app.include_router(sms_router, prefix="/api/v1")
app.include_router(admin_roles_router, prefix="/api/v1")
app.include_router(inbox_public_router, prefix="/api/v1")
app.include_router(inbox_admin_router, prefix="/api/v1")
app.include_router(announcements_public_router, prefix="/api/v1")
app.include_router(announcements_admin_router, prefix="/api/v1")
app.include_router(clusters_public_router, prefix="/api/v1")
app.include_router(clusters_admin_router, prefix="/api/v1")
app.include_router(public_extras_router, prefix="/api/v1")
app.include_router(public_homepage_router, prefix="/api/v1")
app.include_router(analytics_router, prefix="/api/v1")
app.include_router(analytics_public_router, prefix="/api/v1")
app.include_router(tm_admin, prefix="/api/v1")
app.include_router(tm_public, prefix="/api/v1")

app.include_router(ai_public_router, prefix="/api/v1")
app.include_router(ai_admin_router, prefix="/api/v1")
app.include_router(events_public_router, prefix="/api/v1")
app.include_router(galleries_public_router, prefix="/api/v1")
app.include_router(leadership_public_router, prefix="/api/v1")
app.include_router(lookups_router, prefix="/api/v1")

app.include_router(bc_public_router, prefix="/api/v1")
app.include_router(bc_admin_router, prefix="/api/v1")


def _resolve_upload_root() -> Path:
    """Resolve UPLOAD_ROOT; fall back to a local ./uploads if the configured
    path isn't creatable (e.g. a production path on a dev laptop)."""
    candidate = Path(settings.UPLOAD_ROOT)
    try:
        candidate.mkdir(parents=True, exist_ok=True)
        return candidate.resolve()
    except (PermissionError, FileNotFoundError, OSError) as exc:
        fallback = Path(__file__).resolve().parent.parent / "uploads"
        try:
            fallback.mkdir(parents=True, exist_ok=True)
            log.warning(
                "upload_root.fallback",
                configured=str(candidate),
                fallback=str(fallback),
                error=str(exc),
            )
        except OSError:
            # last resort: a temp dir, so the app still boots
            import tempfile

            fallback = Path(tempfile.mkdtemp(prefix="psf_uploads_"))
            log.warning("upload_root.tempdir", path=str(fallback))
        return fallback.resolve()


upload_root = _resolve_upload_root()
app.mount("/uploads", StaticFiles(directory=str(upload_root)), name="uploads")


@app.get("/")
async def root():
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "env": settings.APP_ENV,
        "docs": "/api/docs",
    }
