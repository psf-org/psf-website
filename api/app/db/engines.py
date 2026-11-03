from collections.abc import AsyncIterator

from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import settings


def _engine(url: str) -> AsyncEngine:
    return create_async_engine(
        url,
        pool_size=settings.DB_POOL_SIZE,
        max_overflow=settings.DB_MAX_OVERFLOW,
        pool_pre_ping=True,
        pool_recycle=settings.DB_POOL_RECYCLE_SECONDS,
    )


accounts_engine = _engine(settings.DATABASE_URL)
apex_engine = _engine(settings.APEX_DATABASE_URL)

AccountsSession = async_sessionmaker(
    accounts_engine, class_=AsyncSession, expire_on_commit=False, autoflush=False
)
ApexSession = async_sessionmaker(
    apex_engine, class_=AsyncSession, expire_on_commit=False
)


async def _session(factory: async_sessionmaker) -> AsyncIterator[AsyncSession]:
    async with factory() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise


async def get_accounts_db() -> AsyncIterator[AsyncSession]:
    async for s in _session(AccountsSession):
        yield s


async def get_apex_db() -> AsyncIterator[AsyncSession]:
    async for s in _session(ApexSession):
        yield s


async def ping(engine: AsyncEngine) -> bool:
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


async def dispose_engines() -> None:
    await accounts_engine.dispose()
    await apex_engine.dispose()
