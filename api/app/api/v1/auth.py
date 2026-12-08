from fastapi import APIRouter, Depends, Response, Request, HTTPException, status
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import get_db
from app.api.deps import get_current_user, get_client_ip
from app.models import Account, Session as SessionModel
from app.schemas import (
    LoginRequest,
    LoginResponse,
    RefreshResponse,
    AccountPublic,
    PasswordChangeRequest,
)
from app.services.auth import (
    authenticate_user,
    create_session,
    rotate_session,
    revoke_session,
    change_password,
)
from app.services.jwt import issue_access_token, hash_refresh_token
from app.services.audit import write_audit
from app.modules.rbac.service import active_roles
from app.services.rbac import get_user_privileges

router = APIRouter(prefix="/auth", tags=["auth"])


SESSION_HINT_COOKIE = "psf_session"


def _session_hint(response: Response, alive: bool) -> None:
    response.set_cookie(
        key=SESSION_HINT_COOKIE,
        value="1" if alive else "",
        max_age=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 86400 if alive else 0,
        path="/",
        domain=settings.REFRESH_TOKEN_COOKIE_DOMAIN or None,
        secure=settings.REFRESH_TOKEN_COOKIE_SECURE,
        httponly=True,
        samesite=settings.REFRESH_TOKEN_COOKIE_SAMESITE,
    )


def _set_refresh_cookie(response: Response, raw_token: str) -> None:
    _session_hint(response, True)
    response.set_cookie(
        key=settings.REFRESH_TOKEN_COOKIE_NAME,
        value=raw_token,
        max_age=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path=settings.REFRESH_TOKEN_COOKIE_PATH,
        domain=settings.REFRESH_TOKEN_COOKIE_DOMAIN or None,
        secure=settings.REFRESH_TOKEN_COOKIE_SECURE,
        httponly=True,
        samesite=settings.REFRESH_TOKEN_COOKIE_SAMESITE,
    )


def _clear_refresh_cookie(response: Response) -> None:
    """Delete the refresh cookie.

    A browser only replaces a cookie when name + path + domain match AND the
    security attributes line up. Starlette's delete_cookie defaults to
    secure=False / httponly=False / samesite="lax", so omitting them here
    writes a DIFFERENT cookie and leaves the original in the jar — which is
    what made /login bounce back to /dashboard forever after logout.
    Every attribute below must mirror _set_refresh_cookie.
    """
    _session_hint(response, False)
    response.set_cookie(
        key=settings.REFRESH_TOKEN_COOKIE_NAME,
        value="",
        max_age=0,
        expires=0,
        path=settings.REFRESH_TOKEN_COOKIE_PATH,
        domain=settings.REFRESH_TOKEN_COOKIE_DOMAIN or None,
        secure=settings.REFRESH_TOKEN_COOKIE_SECURE,
        httponly=True,
        samesite=settings.REFRESH_TOKEN_COOKIE_SAMESITE,
    )


async def _complete_login(db, response, account, ip, ua):
    raw_refresh, sess = await create_session(
        db, user_id=account.user_id, ip=ip, user_agent=ua
    )
    access_token, expires_in = issue_access_token(account.user_id, account.role_code)

    await db.commit()

    await write_audit(
        db,
        user_id=account.user_id,
        action_type="login_success",
        entity_type="account",
        entity_id=str(account.user_id),
        ip_address=ip,
        user_agent=ua,
        session_id=sess.session_id,
    )
    privs = await get_user_privileges(db, account.user_id)
    user_data = AccountPublic.model_validate(account)
    user_data.privileges = sorted(privs)

    _set_refresh_cookie(response, raw_refresh)
    return LoginResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=user_data,
        requires_password_change=_must_change(account),
    )


def _must_change(account) -> bool:
    """GUIDE-029: never ask for a change while self-change is paused (the change would be refused)."""
    from app.services.staff import password_pause_active
    if password_pause_active():
        return False
    return bool(account.must_change_password) or _renewal_due(account)


def _renewal_due(account) -> bool:
    """True on/after PASSWORD_RENEW_FROM for a password set before that date."""
    from datetime import date, datetime, timezone
    try:
        due = date.fromisoformat(settings.PASSWORD_RENEW_FROM) if settings.PASSWORD_RENEW_FROM else None
    except ValueError:
        return False
    if due is None or datetime.now(timezone.utc).date() < due:
        return False
    changed = account.password_changed_at
    return changed is None or changed.date() < due


@router.post("/login", response_model=LoginResponse)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    account = await authenticate_user(
        db, email=payload.email, password=payload.password, ip=ip, user_agent=ua
    )
    return await _complete_login(db, response, account, ip, ua)


def _unauthorized_and_clear(detail: str) -> JSONResponse:
    """401 that also expires the refresh cookie.

    An invalid/expired/rotated-away refresh token is worthless, and leaving it
    in the jar makes middleware believe a session exists → /login redirects to
    /dashboard → dashboard can't authenticate → back to /login. Clearing it
    here breaks the loop at the source.
    """
    resp = JSONResponse(
        status_code=status.HTTP_401_UNAUTHORIZED, content={"detail": detail}
    )
    _clear_refresh_cookie(resp)
    return resp


@router.post("/refresh", response_model=RefreshResponse)
async def refresh(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    raw = request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME)
    if not raw:
        return _unauthorized_and_clear("No refresh token")

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")

    try:
        account, new_raw, new_sess = await rotate_session(
            db, raw_refresh_token=raw, ip=ip, user_agent=ua
        )
    except HTTPException as exc:
        if exc.status_code == status.HTTP_401_UNAUTHORIZED:
            return _unauthorized_and_clear(exc.detail or "Invalid refresh token")
        raise

    access_token, expires_in = issue_access_token(account.user_id, account.role_code)

    await db.commit()

    await write_audit(
        user_id=account.user_id,
        action_type="token_refreshed",
        entity_type="session",
        entity_id=str(new_sess.session_id),
        ip_address=ip,
        user_agent=ua,
        session_id=new_sess.session_id,
    )

    _set_refresh_cookie(response, new_raw)
    return RefreshResponse(access_token=access_token, expires_in=expires_in)


@router.post("/logout", status_code=204)
async def logout(
    request: Request, response: Response, db: AsyncSession = Depends(get_db)
):
    raw = request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME)
    if raw:
        await revoke_session(db, raw_refresh_token=raw, reason="logout")
        await db.commit()
    _clear_refresh_cookie(response)


@router.post("/password/change", status_code=204)
async def password_change(
    payload: PasswordChangeRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    account: Account = Depends(get_current_user),
):
    from app.services.staff import is_password_admin, password_pause_active
    if password_pause_active() and not is_password_admin(account):   # GUIDE-029
        raise HTTPException(status_code=403, detail=f"Password changes are paused until {settings.PASSWORD_SELF_CHANGE_FROM} "
                            "while the new site settles. PSF IT sets passwords for now.")
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    current_raw = request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME)
    current_session_id = None
    if current_raw:
        sess = (
            await db.execute(
                select(SessionModel).where(
                    SessionModel.refresh_token_hash == hash_refresh_token(current_raw)
                )
            )
        ).scalar_one_or_none()
        if sess:
            current_session_id = sess.session_id
    await change_password(
        db,
        account=account,
        current_password=payload.current_password,
        new_password=payload.new_password,
        ip=ip,
        user_agent=ua,
        current_session_id=current_session_id,
    )
    await db.commit()


@router.get("/me", response_model=AccountPublic)
async def me(
    account: Account = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    privs = await get_user_privileges(db, account.user_id)
    data = AccountPublic.model_validate(account)
    data.privileges = sorted(privs)
    data.temporary_roles = await active_roles(db, account.user_id)
    return data
