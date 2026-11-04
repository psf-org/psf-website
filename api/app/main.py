import time
import uuid
from contextlib import asynccontextmanager

import structlog
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.common.media import upload_root
from app.core.config import settings
from app.core.errors import install_error_handlers
from app.core.logging import configure_logging, log
from app.db.engines import dispose_engines


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_logging(debug=settings.DEBUG)
    log.info(
        "api.startup",
        env=settings.APP_ENV,
        version=settings.APP_VERSION,
        sms=settings.SMS_PROVIDER,
        email=settings.EMAIL_PROVIDER,
    )
    yield
    await dispose_engines()
    log.info("api.shutdown")


def create_app() -> FastAPI:
    docs = settings.API_DOCS_ENABLED
    app = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        docs_url="/api/docs" if docs else None,
        redoc_url="/api/redoc" if docs else None,
        openapi_url="/api/openapi.json" if docs else None,
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
        max_age=600,
    )

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        rid = request.headers.get("x-request-id") or uuid.uuid4().hex[:16]
        request.state.request_id = rid[:64]
        structlog.contextvars.bind_contextvars(request_id=request.state.request_id)
        start = time.perf_counter()
        try:
            response = await call_next(request)
        finally:
            structlog.contextvars.unbind_contextvars("request_id")
        response.headers["X-Request-ID"] = request.state.request_id
        elapsed = (time.perf_counter() - start) * 1000
        if elapsed > 1500:
            log.warning(
                "api.slow_request",
                path=request.url.path,
                method=request.method,
                ms=round(elapsed),
            )
        return response

    install_error_handlers(app)
    app.include_router(api_router)
    root = upload_root()
    try:
        root.mkdir(parents=True, exist_ok=True)
    except OSError as e:
        raise RuntimeError(
            f"UPLOAD_ROOT {root} is not writable ({e.strerror}). Set UPLOAD_ROOT=./uploads in api/.env"
        ) from e
    app.mount("/uploads", StaticFiles(directory=str(root)), name="uploads")

    @app.get("/", include_in_schema=False)
    async def root_info():
        return {
            "service": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "env": settings.APP_ENV,
        }

    return app


app = create_app()
