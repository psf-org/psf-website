"""One-time "set your password" links (GUIDE-022), sent by SMS (InTouch), or as a WhatsApp link the sender taps.
E-mail can be added the same way once SMTP is ready (send() has a channel switch).

Security: 256-bit random token, only its SHA-256 is stored, works once, expires (1-14 days, default 7), a new link
cancels older ones, using it ends every session of that person, every step is in the audit log. Only staff with
user_manage (super admin, admin) can create links. Forgotten later? An admin sends a new link.
"""

import hashlib
import secrets
import urllib.parse
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.security import hash_password
from app.models import Account
from app.modules.notify.phone import normalize_to_local
from app.services.audit import write_audit


def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def setup_url(token: str) -> str:
    return f"{settings.ACCOUNTS_SITE_URL.rstrip('/')}/setup/{token}"


def guide_url() -> str:
    return f"{settings.ACCOUNTS_SITE_URL.rstrip('/')}/guide"


def message(first_name: str, url: str, days: int) -> str:
    return (f"PSF: Muraho {first_name}. Your PSF staff account is ready. Set your own password here "
            f"(link valid {days} days, works once): {url} . Guide: {guide_url()} . Help: PSF IT.")


@dataclass
class Issued:
    user_id: int
    name: str
    email: str | None
    phone: str | None
    url: str
    expires_at: datetime
    whatsapp_url: str | None
    sms: str = "not sent"


async def issue(db: AsyncSession, account: Account, *, days: int, channel: str, actor_id: int | None) -> Issued:
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires = now + timedelta(days=days)
    await db.execute(text("UPDATE password_setup_links SET cancelled_at = now() "
                          "WHERE user_id = :u AND used_at IS NULL AND cancelled_at IS NULL"), {"u": account.user_id})
    await db.execute(text("INSERT INTO password_setup_links (user_id, token_hash, channel, expires_at, created_by_user_id) "
                          "VALUES (:u, :h, :c, :e, :a)"),
                     {"u": account.user_id, "h": _hash(token), "c": channel, "e": expires, "a": actor_id})
    await db.commit()
    url = setup_url(token)
    phone = normalize_to_local(account.telephone)
    wa = None
    if phone:
        wa = "https://wa.me/250" + phone[1:] + "?text=" + urllib.parse.quote(message(account.firstname or account.full_name, url, days))
    await write_audit(user_id=actor_id, action_type="setup_link_issued", entity_type="account",
                      entity_id=str(account.user_id), after_state={"channel": channel, "expires_at": expires.isoformat()})
    return Issued(account.user_id, account.full_name, account.email, phone, url, expires, wa)


async def send(issued: Issued, first_name: str, days: int) -> str:
    """SMS now; e-mail when SMTP is configured (add here)."""
    if not issued.phone:
        return "no valid phone"
    from app.modules.notify import send_sms
    r = await send_sms(issued.phone, message(first_name, issued.url, days))
    if settings.SMS_PROVIDER != "intouch":
        return f"not sent (SMS_PROVIDER={settings.SMS_PROVIDER})"
    return "sent" if r.ok else f"failed: {r.error}"


async def _row(db: AsyncSession, token: str):
    if not token or len(token) > 100:
        raise HTTPException(status_code=404, detail="This link is not valid")
    row = (await db.execute(text("SELECT link_id, user_id, expires_at, used_at, cancelled_at FROM password_setup_links "
                                 "WHERE token_hash = :h"), {"h": _hash(token)})).mappings().one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="This link is not valid. Ask PSF IT for a new one.")
    if row["used_at"]:
        raise HTTPException(status_code=410, detail="This link was already used. Sign in with your password, or ask PSF IT for a new link.")
    if row["cancelled_at"]:
        raise HTTPException(status_code=410, detail="A newer link was sent to you. Use the most recent SMS.")
    if row["expires_at"] < datetime.now(timezone.utc):
        raise HTTPException(status_code=410, detail="This link has expired. Ask PSF IT for a new one.")
    acc = await db.get(Account, row["user_id"])
    if acc is None or acc.status != "active":
        raise HTTPException(status_code=403, detail="This account is not active. Contact PSF HR.")
    return row, acc


def _mask(email: str | None) -> str | None:
    if not email or "@" not in email:
        return email
    name, dom = email.split("@", 1)
    return (name[:2] + "•" * max(1, len(name) - 2)) + "@" + dom


async def check(db: AsyncSession, token: str) -> dict:
    row, acc = await _row(db, token)
    return {"first_name": acc.firstname, "full_name": acc.full_name, "email": acc.email, "email_masked": _mask(acc.email),
            "expires_at": row["expires_at"].isoformat()}


async def use(db: AsyncSession, token: str, password: str, ip: str | None, user_agent: str | None) -> Account:
    row, acc = await _row(db, token)
    acc.password_hash = hash_password(password)
    acc.password_changed_at = datetime.now(timezone.utc)
    acc.must_change_password = False
    acc.failed_login_count = 0
    acc.locked_until = None
    await db.execute(text("UPDATE password_setup_links SET used_at = now() WHERE link_id = :i"), {"i": row["link_id"]})
    await db.execute(text("UPDATE sessions SET revoked_at = now() WHERE user_id = :u AND revoked_at IS NULL"), {"u": acc.user_id})
    await db.commit()
    await write_audit(user_id=acc.user_id, action_type="password_set_by_link", entity_type="account",
                      entity_id=str(acc.user_id), ip_address=ip, user_agent=user_agent)
    return acc


async def accounts_by(db: AsyncSession, *, user_ids: list[int] | None = None, emails: list[str] | None = None,
                      never_signed_in: bool = False, limit: int | None = None) -> list[Account]:
    q = select(Account).where(Account.status == "active")
    if user_ids:
        q = q.where(Account.user_id.in_(user_ids))
    if emails:
        from sqlalchemy import func
        q = q.where(func.lower(Account.email).in_([e.lower() for e in emails]))
    if never_signed_in:
        q = q.where(Account.last_login_at.is_(None), Account.role_code != "R01")
    q = q.order_by(Account.lastname, Account.firstname)
    if limit:
        q = q.limit(limit)
    return list((await db.execute(q)).scalars().all())
