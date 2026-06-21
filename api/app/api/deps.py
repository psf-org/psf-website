from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from jose import JWTError

from app.db.session import get_db
from app.models import Account
from app.services.jwt import decode_access_token
from app.services.rbac import get_user_privileges


bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> Account:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = decode_access_token(credentials.credentials)
    except JWTError as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {e}")
    if payload.get("typ") != "access":
        raise HTTPException(status_code=401, detail="Wrong token type")
    user_id = int(payload["sub"])
    account = (
        await db.execute(select(Account).where(Account.user_id == user_id))
    ).scalar_one_or_none()
    if account is None or account.status != "active":
        raise HTTPException(status_code=401, detail="Account inactive")
    request.state.current_user = account
    return account


def get_client_ip(request: Request) -> str | None:
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[0].strip()
    return request.client.host if request.client else None


def require_role(*allowed: str):
    async def checker(account: Account = Depends(get_current_user)) -> Account:
        if account.role_code not in allowed:
            raise HTTPException(
                status_code=403, detail=f"Requires role: {', '.join(allowed)}"
            )
        return account

    return checker


def require_privilege(*required: str):
    async def checker(
        request: Request,
        account: Account = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> Account:
        privs = await get_user_privileges(db, account.user_id)
        missing = [r for r in required if r not in privs]
        if missing:
            raise HTTPException(
                status_code=403, detail=f"Missing privilege: {', '.join(missing)}"
            )
        request.state.user_privileges = privs
        return account

    return checker
