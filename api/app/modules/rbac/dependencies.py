from ipaddress import ip_address
from typing import Annotated

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import TokenError, decode_access_token
from app.db.engines import get_accounts_db
from app.models import Account
from app.modules.rbac.service import get_user_privileges

bearer_scheme = HTTPBearer(auto_error=False)
_AUTH = {"WWW-Authenticate": "Bearer"}


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED, detail=detail, headers=_AUTH
    )


def _valid_ip(v: str) -> str | None:
    try:
        return str(ip_address(v.strip()))
    except ValueError:
        return None


def get_client_ip(request: Request) -> str | None:
    peer = request.client.host if request.client else None
    trusted = set(settings.TRUSTED_PROXIES)
    if peer not in trusted:
        return peer
    hops = [
        h
        for h in (
            _valid_ip(x) for x in request.headers.get("x-forwarded-for", "").split(",")
        )
        if h
    ]
    for hop in reversed(hops):
        if hop not in trusted:
            return hop
    real = _valid_ip(request.headers.get("x-real-ip", ""))
    return real or peer


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_accounts_db),
) -> Account:
    if credentials is None:
        raise _unauthorized("Not authenticated")
    try:
        payload = decode_access_token(credentials.credentials)
    except TokenError:
        raise _unauthorized("Session expired or invalid. Sign in again.")
    if payload.get("typ") != "access":
        raise _unauthorized("Wrong token type")
    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError):
        raise _unauthorized("Invalid token subject")
    account = (
        await db.execute(select(Account).where(Account.user_id == user_id))
    ).scalar_one_or_none()
    if account is None or account.status != "active":
        raise _unauthorized("Account inactive")
    request.state.current_user = account
    return account


async def _privileges(request: Request, db: AsyncSession, account: Account) -> set[str]:
    cached = getattr(request.state, "user_privileges", None)
    if cached is None:
        cached = await get_user_privileges(db, account.user_id)
        request.state.user_privileges = cached
    return cached


def require_privilege(*required: str):
    async def checker(
        request: Request,
        account: Account = Depends(get_current_user),
        db: AsyncSession = Depends(get_accounts_db),
    ) -> Account:
        privs = await _privileges(request, db, account)
        missing = [r for r in required if r not in privs]
        if missing:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Missing privilege: {', '.join(missing)}",
            )
        return account

    checker.required_privileges = required
    return checker


def require_any_privilege(*options: str):
    async def checker(
        request: Request,
        account: Account = Depends(get_current_user),
        db: AsyncSession = Depends(get_accounts_db),
    ) -> Account:
        if not set(options) & await _privileges(request, db, account):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires one of: {', '.join(options)}",
            )
        return account

    checker.required_privileges = options
    return checker


def require_role(*allowed: str):
    async def checker(account: Account = Depends(get_current_user)) -> Account:
        if account.role_code not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires role: {', '.join(allowed)}",
            )
        return account

    return checker


CurrentUser = Annotated[Account, Depends(get_current_user)]
ClientIP = Annotated[str | None, Depends(get_client_ip)]
