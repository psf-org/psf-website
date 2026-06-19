import secrets
import hashlib
from datetime import datetime, timezone, timedelta
from sqlalchemy import select, update, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models import OtpCode


def _now() -> datetime:
    return datetime.now(timezone.utc)


def generate_otp_code() -> str:
    return "".join(secrets.choice("0123456789") for _ in range(settings.OTP_LENGTH))


def hash_otp_code(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


async def issue_otp(
    db: AsyncSession,
    *,
    user_id: int,
    purpose: str = "login",
    delivery_channel: str = "sms",
    delivered_to: str | None = None,
    ip: str | None = None,
) -> str:
    code = generate_otp_code()
    code_hash = hash_otp_code(code)

    await db.execute(
        update(OtpCode)
        .where(
            and_(
                OtpCode.user_id == user_id,
                OtpCode.purpose == purpose,
                OtpCode.consumed_at.is_(None),
            )
        )
        .values(consumed_at=_now())
    )

    otp = OtpCode(
        user_id=user_id,
        purpose=purpose,
        code_hash=code_hash,
        delivery_channel=delivery_channel,
        delivered_to=delivered_to,
        attempts=0,
        max_attempts=settings.OTP_MAX_ATTEMPTS,
        expires_at=_now() + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
        ip_address=ip,
        created_at=_now(),
    )
    db.add(otp)
    await db.flush()
    return code


async def verify_otp(
    db: AsyncSession,
    *,
    user_id: int,
    purpose: str,
    code: str,
) -> tuple[bool, str | None]:
    stmt = (
        select(OtpCode)
        .where(
            and_(
                OtpCode.user_id == user_id,
                OtpCode.purpose == purpose,
                OtpCode.consumed_at.is_(None),
            )
        )
        .order_by(OtpCode.created_at.desc())
        .limit(1)
    )
    otp = (await db.execute(stmt)).scalar_one_or_none()

    if otp is None:
        return False, "no_active_otp"

    now = _now()

    if otp.expires_at < now:
        otp.consumed_at = now
        return False, "expired"

    if otp.attempts >= otp.max_attempts:
        otp.consumed_at = now
        return False, "max_attempts"

    if hash_otp_code(code) != otp.code_hash:
        otp.attempts += 1
        if otp.attempts >= otp.max_attempts:
            otp.consumed_at = now
            return False, "max_attempts"
        return False, "invalid_code"

    otp.consumed_at = now
    return True, None
