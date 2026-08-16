"""
Apex database session — used by content routes only.

This is the public-content database (psf_apex), separate from psf_accounts.
Admin writes go through the same FastAPI backend; public reads (from
psf.org.rw) will go through a separate read-only API.
"""

from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from app.core.config import settings

apex_engine = create_async_engine(
    settings.APEX_DATABASE_URL, echo=False, pool_pre_ping=True
)

ApexSessionLocal = async_sessionmaker(
    apex_engine, class_=AsyncSession, expire_on_commit=False
)


async def get_apex_db() -> AsyncSession:
    """FastAPI dependency for routes that need the apex (content) database."""
    async with ApexSessionLocal() as session:
        yield session
