<<<<<<< HEAD
from fastapi import APIRouter, Depends, Response, Request, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
=======
from typing import Union
from fastapi import APIRouter, Depends, Response, Request, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from jose import JWTError

from app.core.config import settings
from app.core.logging import log
>>>>>>> feature/auth-otp-sms
from app.db.session import get_db
from app.api.deps import get_current_user, get_client_ip
from app.models import Account
from app.schemas import (
    LoginRequest,
    LoginResponse,
    RefreshResponse,
    AccountPublic,
    PasswordChangeRequest,
<<<<<<< HEAD
=======
    OtpRequiredResponse,
    OtpVerifyRequest,
    OtpResendRequest,
>>>>>>> feature/auth-otp-sms
)
from app.services.auth import (
    authenticate_user,
    create_session,
    rotate_session,
    revoke_session,
    change_password,
)
<<<<<<< HEAD
from app.services.jwt import issue_access_token
from app.services.audit import write_audit
=======
from app.services.jwt import (
    issue_access_token,
    issue_otp_ticket,
    decode_otp_ticket,
    hash_refresh_token,
)
from app.services.audit import write_audit
from app.services.otp import issue_otp, verify_otp
from app.services.sms import send_otp_sms, mask_phone, SMSException
from app.models import Session as SessionModel
>>>>>>> feature/auth-otp-sms

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_refresh_cookie(response: Response, raw_token: str) -> None:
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
    response.delete_cookie(
        key=settings.REFRESH_TOKEN_COOKIE_NAME,
        path=settings.REFRESH_TOKEN_COOKIE_PATH,
        domain=settings.REFRESH_TOKEN_COOKIE_DOMAIN or None,
    )


<<<<<<< HEAD
@router.post("/login", response_model=LoginResponse)
=======
async def _complete_login(db, response, account, ip, ua):
    raw_refresh, sess = await create_session(
        db, user_id=account.user_id, ip=ip, user_agent=ua
    )
    access_token, expires_in = issue_access_token(account.user_id, account.role_code)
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
    await db.commit()
    _set_refresh_cookie(response, raw_refresh)
    return LoginResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=AccountPublic.model_validate(account),
        requires_password_change=account.must_change_password,
    )


@router.post("/login", response_model=Union[LoginResponse, OtpRequiredResponse])
>>>>>>> feature/auth-otp-sms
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

<<<<<<< HEAD
    raw_refresh, sess = await create_session(
        db, user_id=account.user_id, ip=ip, user_agent=ua
    )
    access_token, expires_in = issue_access_token(account.user_id, account.role_code)
=======
    if account.role_code in settings.OTP_REQUIRED_ROLES:
        code = await issue_otp(
            db,
            user_id=account.user_id,
            purpose="login",
            delivery_channel="sms",
            delivered_to=account.telephone,
            ip=ip,
        )
        ticket, ticket_expires = issue_otp_ticket(account.user_id, account.role_code)

        try:
            await send_otp_sms(account.telephone, code)
        except SMSException as e:
            log.error("login.otp_sms_failed", error=str(e), user_id=account.user_id)

        await write_audit(
            db,
            user_id=account.user_id,
            action_type="otp_issued",
            entity_type="account",
            entity_id=str(account.user_id),
            ip_address=ip,
            user_agent=ua,
            extra_metadata={"channel": "sms"},
        )
        await db.commit()

        return OtpRequiredResponse(
            requires_otp=True,
            ticket=ticket,
            ticket_expires_in=ticket_expires,
            method="sms",
            masked_destination=mask_phone(account.telephone),
        )

    return await _complete_login(db, response, account, ip, ua)


@router.post("/otp/verify", response_model=LoginResponse)
async def otp_verify(
    payload: OtpVerifyRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")

    try:
        ticket_payload = decode_otp_ticket(payload.ticket)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired ticket"
        )

    user_id = int(ticket_payload["sub"])
    purpose = ticket_payload.get("otp_purpose", "login")

    ok, reason = await verify_otp(
        db, user_id=user_id, purpose=purpose, code=payload.code
    )

    if not ok:
        await write_audit(
            db,
            user_id=user_id,
            action_type="otp_verify_failed",
            entity_type="account",
            entity_id=str(user_id),
            ip_address=ip,
            user_agent=ua,
            extra_metadata={"reason": reason},
        )
        await db.commit()
        detail = {
            "expired": "Code expired. Request a new one.",
            "max_attempts": "Too many invalid attempts. Request a new code.",
            "invalid_code": "Invalid code.",
            "no_active_otp": "No active code. Request a new one.",
        }.get(reason, "Verification failed")
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=detail)

    account = (
        await db.execute(select(Account).where(Account.user_id == user_id))
    ).scalar_one_or_none()
    if account is None or account.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Account is not active"
        )
>>>>>>> feature/auth-otp-sms

    await write_audit(
        db,
        user_id=account.user_id,
<<<<<<< HEAD
        action_type="login_success",
=======
        action_type="otp_verified",
        entity_type="account",
        entity_id=str(account.user_id),
        ip_address=ip,
        user_agent=ua,
    )

    return await _complete_login(db, response, account, ip, ua)


@router.post("/otp/resend", response_model=OtpRequiredResponse)
async def otp_resend(
    payload: OtpResendRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")

    try:
        ticket_payload = decode_otp_ticket(payload.ticket)
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired ticket"
        )

    user_id = int(ticket_payload["sub"])
    account = (
        await db.execute(select(Account).where(Account.user_id == user_id))
    ).scalar_one_or_none()
    if account is None or account.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Account is not active"
        )

    code = await issue_otp(
        db,
        user_id=account.user_id,
        purpose="login",
        delivery_channel="sms",
        delivered_to=account.telephone,
        ip=ip,
    )
    ticket, ticket_expires = issue_otp_ticket(account.user_id, account.role_code)

    try:
        await send_otp_sms(account.telephone, code)
    except SMSException as e:
        log.error("login.otp_resend_failed", error=str(e), user_id=account.user_id)

    await write_audit(
        db,
        user_id=account.user_id,
        action_type="otp_resent",
>>>>>>> feature/auth-otp-sms
        entity_type="account",
        entity_id=str(account.user_id),
        ip_address=ip,
        user_agent=ua,
<<<<<<< HEAD
        session_id=sess.session_id,
    )
    await db.commit()

    _set_refresh_cookie(response, raw_refresh)

    return LoginResponse(
        access_token=access_token,
        expires_in=expires_in,
        user=AccountPublic.model_validate(account),
        requires_password_change=account.must_change_password,
=======
    )
    await db.commit()

    return OtpRequiredResponse(
        requires_otp=True,
        ticket=ticket,
        ticket_expires_in=ticket_expires,
        method="sms",
        masked_destination=mask_phone(account.telephone),
>>>>>>> feature/auth-otp-sms
    )


@router.post("/refresh", response_model=RefreshResponse)
async def refresh(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    raw = request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME)
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="No refresh token"
        )

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    account, new_raw, new_sess = await rotate_session(
        db, raw_refresh_token=raw, ip=ip, user_agent=ua
    )
    access_token, expires_in = issue_access_token(account.user_id, account.role_code)

    await write_audit(
        db,
        user_id=account.user_id,
        action_type="token_refreshed",
        entity_type="session",
        entity_id=str(new_sess.session_id),
        ip_address=ip,
        user_agent=ua,
        session_id=new_sess.session_id,
    )
    await db.commit()

    _set_refresh_cookie(response, new_raw)
    return RefreshResponse(access_token=access_token, expires_in=expires_in)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
):
    raw = request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME)
    if raw:
        await revoke_session(db, raw_refresh_token=raw, reason="logout")
        await db.commit()
    _clear_refresh_cookie(response)


@router.post("/password/change", status_code=status.HTTP_204_NO_CONTENT)
async def password_change(
    payload: PasswordChangeRequest,
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
    account: Account = Depends(get_current_user),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
<<<<<<< HEAD

    current_raw = request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME)
    current_session_id = None
    if current_raw:
        from app.services.jwt import hash_refresh_token
        from app.models import Session as SessionModel
        from sqlalchemy import select

=======
    current_raw = request.cookies.get(settings.REFRESH_TOKEN_COOKIE_NAME)
    current_session_id = None
    if current_raw:
>>>>>>> feature/auth-otp-sms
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
async def me(account: Account = Depends(get_current_user)):
    return AccountPublic.model_validate(account)
