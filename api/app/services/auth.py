from datetime import datetime, timezone, timedelta

from sqlalchemy import select, update, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status

from app.core.config import settings
from app.core.logging import log
from app.db.session import AsyncSessionLocal
from app.models import Account, Session as SessionModel, LoginAttempt
from app.services.password import verify_password, hash_password
from app.services.jwt import (
    issue_access_token,
    generate_refresh_token,
    hash_refresh_token,
)
from app.services.audit import write_audit


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def log_attempt(
    *,
    email: str,
    user_id: int | None,
    ip: str | None,
    user_agent: str | None,
    success: bool,
    failure_reason: str | None = None,
) -> None:
    try:
        async with AsyncSessionLocal() as logdb:
            attempt = LoginAttempt(
                email=email,
                user_id=user_id,
                ip_address=ip,
                user_agent=user_agent,
                success=success,
                failure_reason=failure_reason,
                attempted_at=_now(),
            )
            logdb.add(attempt)
            await logdb.commit()
    except Exception as e:
        log.error("log_attempt.failed", error=str(e), email=email)


async def authenticate_user(
    db: AsyncSession,
    *,
    email: str,
    password: str,
    ip: str | None,
    user_agent: str | None,
) -> Account:
    stmt = select(Account).where(Account.email == email)
    account = (await db.execute(stmt)).scalar_one_or_none()

    if account is None:
        await log_attempt(
            email=email,
            user_id=None,
            ip=ip,
            user_agent=user_agent,
            success=False,
            failure_reason="account_not_found",
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials"
        )

    if account.status != "active":
        await log_attempt(
            email=email,
            user_id=account.user_id,
            ip=ip,
            user_agent=user_agent,
            success=False,
            failure_reason=f"status_{account.status}",
        )
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail=f"Account is {account.status}"
        )

    if account.locked_until and account.locked_until > _now():
        await log_attempt(
            email=email,
            user_id=account.user_id,
            ip=ip,
            user_agent=user_agent,
            success=False,
            failure_reason="locked",
        )
        raise HTTPException(
            status_code=status.HTTP_423_LOCKED,
            detail=f"Account locked until {account.locked_until.isoformat()}",
        )

    if not verify_password(password, account.password_hash):
        account.failed_login_count = (account.failed_login_count or 0) + 1
        failure_reason = "invalid_password"
        if account.failed_login_count >= settings.PASSWORD_LOCKOUT_THRESHOLD:
            account.locked_until = _now() + timedelta(
                minutes=settings.PASSWORD_LOCKOUT_MINUTES
            )
            failure_reason = "locked_after_threshold"
        await db.commit()
        await log_attempt(
            email=email,
            user_id=account.user_id,
            ip=ip,
            user_agent=user_agent,
            success=False,
            failure_reason=failure_reason,
        )
        await write_audit(
            user_id=account.user_id,
            action_type="login_failure",
            entity_type="account",
            entity_id=str(account.user_id),
            ip_address=ip,
            user_agent=user_agent,
            extra_metadata={
                "reason": failure_reason,
                "fail_count": account.failed_login_count,
            },
        )
        if failure_reason == "locked_after_threshold":
            raise HTTPException(
                status_code=status.HTTP_423_LOCKED,
                detail="Account locked due to repeated failures",
            )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials"
        )

    account.failed_login_count = 0
    account.locked_until = None
    account.last_login_at = _now()
    account.last_login_ip = ip
    await db.commit()
    await log_attempt(
        email=email, user_id=account.user_id, ip=ip, user_agent=user_agent, success=True
    )
    return account


async def create_session(
    db: AsyncSession,
    *,
    user_id: int,
    ip: str | None,
    user_agent: str | None,
    device_label: str | None = None,
) -> tuple[str, SessionModel]:
    raw, hashed, expires_at = generate_refresh_token()
    sess = SessionModel(
        user_id=user_id,
        refresh_token_hash=hashed,
        device_label=device_label,
        user_agent=user_agent,
        ip_address=ip,
        issued_at=_now(),
        last_used_at=_now(),
        expires_at=expires_at,
    )
    db.add(sess)
    await db.flush()
    return raw, sess


async def rotate_session(
    db: AsyncSession, *, raw_refresh_token: str, ip: str | None, user_agent: str | None
) -> tuple[Account, str, SessionModel]:
    hashed = hash_refresh_token(raw_refresh_token)
    stmt = select(SessionModel).where(SessionModel.refresh_token_hash == hashed)
    sess = (await db.execute(stmt)).scalar_one_or_none()

    if sess is None or sess.revoked_at is not None or sess.expires_at < _now():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token"
        )

    account = (
        await db.execute(select(Account).where(Account.user_id == sess.user_id))
    ).scalar_one()
    if account.status != "active":
        sess.revoked_at = _now()
        sess.revoked_reason = "account_inactive"
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail=f"Account is {account.status}"
        )

    sess.revoked_at = _now()
    sess.revoked_reason = "rotated"

    new_raw, new_sess = await create_session(
        db,
        user_id=account.user_id,
        ip=ip,
        user_agent=user_agent,
        device_label=sess.device_label,
    )
    return account, new_raw, new_sess


async def revoke_session(
    db: AsyncSession, *, raw_refresh_token: str, reason: str = "logout"
) -> None:
    hashed = hash_refresh_token(raw_refresh_token)
    stmt = (
        update(SessionModel)
        .where(
            and_(
                SessionModel.refresh_token_hash == hashed,
                SessionModel.revoked_at.is_(None),
            )
        )
        .values(revoked_at=_now(), revoked_reason=reason)
    )
    await db.execute(stmt)


async def revoke_all_sessions_except(
    db: AsyncSession,
    *,
    user_id: int,
    except_session_id: int | None = None,
    reason: str = "password_changed",
) -> int:
    stmt = update(SessionModel).where(
        and_(SessionModel.user_id == user_id, SessionModel.revoked_at.is_(None))
    )
    if except_session_id is not None:
        stmt = stmt.where(SessionModel.session_id != except_session_id)
    stmt = stmt.values(revoked_at=_now(), revoked_reason=reason)
    result = await db.execute(stmt)
    return result.rowcount or 0


async def change_password(
    db: AsyncSession,
    *,
    account: Account,
    current_password: str,
    new_password: str,
    ip: str | None,
    user_agent: str | None,
    current_session_id: int | None,
) -> None:
    if not verify_password(current_password, account.password_hash):
        await write_audit(
            user_id=account.user_id,
            action_type="password_change_failed",
            entity_type="account",
            entity_id=str(account.user_id),
            ip_address=ip,
            user_agent=user_agent,
            extra_metadata={"reason": "wrong_current"},
        )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect",
        )

    if verify_password(new_password, account.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must differ from current",
        )

    account.password_hash = hash_password(new_password)
    account.password_changed_at = _now()
    account.must_change_password = False

    revoked = await revoke_all_sessions_except(
        db, user_id=account.user_id, except_session_id=current_session_id
    )
    await write_audit(
        user_id=account.user_id,
        action_type="password_changed",
        entity_type="account",
        entity_id=str(account.user_id),
        ip_address=ip,
        user_agent=user_agent,
        extra_metadata={"sessions_revoked": revoked},
    )
