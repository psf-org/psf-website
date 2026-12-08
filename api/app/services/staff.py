import secrets
import string
from datetime import datetime, date, timezone
from app.services.timeline_text import friendly_note

from sqlalchemy import select, func, update as sql_update, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status

from app.models.people import AccessChange
from app.models import (
    Account,
    EmploymentTimeline,
    Session as SessionModel,
    Position,
    Department,
)
from app.services.password import hash_password
from app.services.audit import write_audit
from app.core.config import settings


def _now() -> datetime:
    return datetime.now(timezone.utc)


def generate_temp_password(length: int = 16) -> str:
    """Temporary password with mixed case + digits + symbol."""
    alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
    while True:
        pwd = "".join(secrets.choice(alphabet) for _ in range(length))
        if (
            any(c.islower() for c in pwd)
            and any(c.isupper() for c in pwd)
            and any(c.isdigit() for c in pwd)
        ):
            return pwd


# ============================================================================
# READ
# ============================================================================
async def list_staff(
    db: AsyncSession,
    *,
    status_filter: str | None = None,
    role_filter: str | None = None,
    department_filter: str | None = None,
    q: str | None = None,
    page: int = 1,
    size: int = 20,
) -> tuple[list[Account], int]:
    filters = []
    if status_filter:
        filters.append(Account.status == status_filter)
    if role_filter:
        filters.append(Account.role_code == role_filter)
    if department_filter:
        filters.append(Account.department_code == department_filter)
    if q:
        like = f"%{q.lower()}%"
        filters.append(
            or_(
                func.lower(Account.username).like(like),
                func.lower(Account.email).like(like),
                func.lower(Account.firstname).like(like),
                func.lower(Account.lastname).like(like),
            )
        )

    base = select(Account)
    if filters:
        base = base.where(and_(*filters))

    total = (
        await db.execute(select(func.count()).select_from(base.subquery()))
    ).scalar_one()

    rows = (
        (
            await db.execute(
                base.order_by(Account.lastname.asc(), Account.firstname.asc())
                .offset((page - 1) * size)
                .limit(size)
            )
        )
        .scalars()
        .all()
    )
    return list(rows), total


async def get_staff(db: AsyncSession, user_id: int) -> Account:
    account = (
        await db.execute(select(Account).where(Account.user_id == user_id))
    ).scalar_one_or_none()
    if account is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Staff not found"
        )
    return account


# ============================================================================
# CREATE
# ============================================================================
async def create_staff(
    db: AsyncSession,
    *,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> tuple[Account, str]:
    existing = (
        await db.execute(
            select(Account).where(
                or_(
                    Account.email == payload.email,
                    Account.username == payload.username,
                )
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email already in use",
        )

    # Safe: works whether or not the schema carries initial_password.
    raw_password = (
        getattr(payload, "initial_password", None) or generate_temp_password()
    )
    now_ts = _now()
    join_dt = getattr(payload, "join_date", None) or date.today()

    account = Account(
        username=payload.username,
        firstname=payload.firstname,
        lastname=payload.lastname,
        gender=getattr(payload, "gender", "unspecified"),
        email=payload.email,
        telephone=getattr(payload, "telephone", None),
        role_code=payload.role_code,
        department_code=payload.department_code or None,
        position_code=payload.position_code or None,
        status="active",
        password_hash=hash_password(raw_password),
        password_changed_at=now_ts,
        must_change_password=True,
        biography="",
        join_date=join_dt,
        preferred_locale="en",
        is_public_visible=False,
        ai_indexable=False,
        failed_login_count=0,
        extra_metadata={},
        created_at=now_ts,
        updated_at=now_ts,
    )
    db.add(account)
    await db.flush()  # populate account.user_id

    db.add(
        EmploymentTimeline(
            user_id=account.user_id,
            position_code=account.position_code,
            department_code=account.department_code,
            role_code=account.role_code,
            started_at=join_dt,
            change_reason="hired",
            notes=friendly_note("hired"),
            is_visible_on_profile=True,
            created_by_user_id=actor_id,
            created_at=now_ts,
        )
    )

    await db.commit()
    await db.refresh(account)

    await write_audit(
        user_id=actor_id,
        action_type="staff_created",
        entity_type="account",
        entity_id=str(account.user_id),
        after_state={
            "username": account.username,
            "email": account.email,
            "role_code": account.role_code,
            "department_code": account.department_code,
            "position_code": account.position_code,
        },
        ip_address=ip,
        user_agent=user_agent,
    )

    return account, raw_password


# ============================================================================
# UPDATE
# ============================================================================
async def update_staff(
    db: AsyncSession,
    *,
    user_id: int,
    payload,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Account:
    account = await get_staff(db, user_id)

    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return account

    # title_override lives in accounts.metadata (JSONB), not a column.
    _TITLE_UNSET = object()
    title_override = updates.pop("title_override", _TITLE_UNSET)
    if title_override is not _TITLE_UNSET:
        meta = dict(account.extra_metadata or {})
        cleaned = (title_override or "").strip()
        if cleaned:
            meta["title_override"] = cleaned
        else:
            meta.pop("title_override", None)
        account.extra_metadata = meta

    # Email collision guard
    if "email" in updates and updates["email"] != account.email:
        clash = (
            await db.execute(
                select(Account).where(
                    Account.email == updates["email"],
                    Account.user_id != user_id,
                )
            )
        ).scalar_one_or_none()
        if clash:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Email {updates['email']} is already in use",
            )

    before = {k: getattr(account, k) for k in updates.keys()}

    role_changed = "role_code" in updates and updates["role_code"] != account.role_code
    dept_changed = (
        "department_code" in updates
        and updates["department_code"] != account.department_code
    )
    pos_changed = (
        "position_code" in updates and updates["position_code"] != account.position_code
    )

    if role_changed or dept_changed or pos_changed:
        today = date.today()
        # Close all open timeline rows (defensive)
        await db.execute(
            sql_update(EmploymentTimeline)
            .where(
                EmploymentTimeline.user_id == account.user_id,
                EmploymentTimeline.ended_at.is_(None),
            )
            .values(ended_at=today)
        )
        # Valid change_reason per chk_timeline_reason
        reason = "promotion" if pos_changed else "transfer" if dept_changed else "other"
        db.add(
            EmploymentTimeline(
                user_id=account.user_id,
                position_code=updates.get("position_code", account.position_code),
                department_code=updates.get("department_code", account.department_code),
                role_code=updates.get("role_code", account.role_code),
                started_at=today,
                change_reason=reason,
                notes=friendly_note(reason),
                is_visible_on_profile=True,
                created_by_user_id=actor_id,
                created_at=_now(),
            )
        )

    if role_changed:
        db.add(AccessChange(user_id=account.user_id, actor_user_id=actor_id, action="role_changed",
                            old_value=account.role_code, new_value=updates["role_code"], reason="Staff record updated"))

    for k, v in updates.items():
        setattr(account, k, v)
    account.updated_at = _now()

    await db.commit()
    await db.refresh(account)

    after = {k: getattr(account, k) for k in updates.keys()}
    await write_audit(
        user_id=actor_id,
        action_type="staff_updated",
        entity_type="account",
        entity_id=str(account.user_id),
        before_state={k: str(v) if v is not None else None for k, v in before.items()},
        after_state={k: str(v) if v is not None else None for k, v in after.items()},
        ip_address=ip,
        user_agent=user_agent,
        extra_metadata={
            "role_changed": role_changed,
            "dept_changed": dept_changed,
            "pos_changed": pos_changed,
        },
    )
    return account


# ============================================================================
# EMPLOYMENT TIMELINE (read) — foundation for cards & performance contracts
# ============================================================================
async def get_employment_timeline(db, user_id: int) -> dict:
    account = await get_staff(db, user_id)
    rows = (
        await db.execute(
            select(EmploymentTimeline, Position, Department)
            .outerjoin(
                Position, Position.position_code == EmploymentTimeline.position_code
            )
            .outerjoin(
                Department,
                Department.department_code == EmploymentTimeline.department_code,
            )
            .where(EmploymentTimeline.user_id == user_id)
            .order_by(EmploymentTimeline.started_at.desc())
        )
    ).all()
    items = [
        {
            "timeline_id": tl.timeline_id,
            "position_code": tl.position_code,
            "position_name": pos.position_name if pos else None,
            "department_code": tl.department_code,
            "department_name": dept.department_name if dept else None,
            "role_code": tl.role_code,
            "started_at": tl.started_at,
            "ended_at": tl.ended_at,
            "change_reason": tl.change_reason,
            "notes": tl.notes,
            "is_current": tl.ended_at is None,
        }
        for (tl, pos, dept) in rows
    ]
    tenure_days = (date.today() - account.join_date).days if account.join_date else None
    current = next((i for i in items if i["is_current"]), None)
    return {
        "user_id": account.user_id,
        "full_name": f"{account.firstname} {account.lastname}",
        "current_position": current["position_name"] if current else None,
        "current_department": current["department_name"] if current else None,
        "join_date": account.join_date,
        "tenure_days": tenure_days,
        "items": items,
    }


# ============================================================================
# DEACTIVATE
# ============================================================================
async def deactivate_staff(
    db: AsyncSession,
    *,
    user_id: int,
    actor_id: int,
    reason: str | None,
    ip: str | None,
    user_agent: str | None,
) -> Account:
    if user_id == actor_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot deactivate your own account. Ask another super admin.",
        )

    account = await get_staff(db, user_id)
    if account.status == "inactive":
        return account

    before_status = account.status
    now_ts = _now()
    today = date.today()

    account.status = "inactive"
    account.deactivated_at = now_ts
    account.deactivated_by_user_id = actor_id
    account.deactivation_reason = reason or "administrative"
    account.failed_login_count = 0
    account.locked_until = None
    account.is_public_visible = False
    account.updated_at = now_ts

    await db.execute(
        sql_update(SessionModel)
        .where(SessionModel.user_id == user_id, SessionModel.revoked_at.is_(None))
        .values(revoked_at=now_ts, revoked_reason="staff_deactivated")
    )
    await db.execute(
        sql_update(EmploymentTimeline)
        .where(
            EmploymentTimeline.user_id == user_id,
            EmploymentTimeline.ended_at.is_(None),
        )
        .values(ended_at=today)
    )

    await db.commit()
    await db.refresh(account)

    await write_audit(
        user_id=actor_id,
        action_type="staff_deactivated",
        entity_type="account",
        entity_id=str(account.user_id),
        before_state={"status": before_status},
        after_state={
            "status": "inactive",
            "deactivation_reason": account.deactivation_reason,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return account


# ============================================================================
# REACTIVATE
# ============================================================================
async def reactivate_staff(
    db: AsyncSession,
    *,
    user_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Account:
    account = await get_staff(db, user_id)
    if account.status == "active":
        return account

    before_status = account.status
    now_ts = _now()

    account.status = "active"
    account.deactivated_at = None
    account.deactivated_by_user_id = None
    account.deactivation_reason = None
    account.failed_login_count = 0
    account.locked_until = None
    account.updated_at = now_ts

    await db.commit()
    await db.refresh(account)

    await write_audit(
        user_id=actor_id,
        action_type="staff_reactivated",
        entity_type="account",
        entity_id=str(account.user_id),
        before_state={"status": before_status},
        after_state={"status": "active"},
        ip_address=ip,
        user_agent=user_agent,
    )
    return account


# ============================================================================
# RESET PASSWORD
# ============================================================================
async def reset_staff_password(
    db: AsyncSession,
    *,
    user_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> str:
    if user_id == actor_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot reset your own password from staff management. "
            "Use the Change Password flow from your profile instead.",
        )

    account = await get_staff(db, user_id)
    new_password = generate_temp_password()
    now_ts = _now()

    account.password_hash = hash_password(new_password)
    account.must_change_password = not password_pause_active()   # GUIDE-029: no forced change during the pause
    account.password_changed_at = now_ts
    account.failed_login_count = 0
    account.locked_until = None
    account.updated_at = now_ts

    await db.execute(
        sql_update(SessionModel)
        .where(SessionModel.user_id == user_id, SessionModel.revoked_at.is_(None))
        .values(revoked_at=now_ts, revoked_reason="password_reset_by_admin")
    )

    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="staff_password_reset",
        entity_type="account",
        entity_id=str(account.user_id),
        ip_address=ip,
        user_agent=user_agent,
        extra_metadata={"forced_change_required": True},
    )
    return new_password


# ---------------------------------------------------------------- GUIDE-029: IT sets passwords in the first months
def password_pause_active() -> bool:
    """True before PASSWORD_SELF_CHANGE_FROM: staff cannot change their own password, IT sets it for them."""
    from datetime import date
    try:
        until = date.fromisoformat(settings.PASSWORD_SELF_CHANGE_FROM) if settings.PASSWORD_SELF_CHANGE_FROM else None
    except ValueError:
        return False
    return until is not None and _now().date() < until


def is_password_admin(account) -> bool:
    """Super admin, and listed in PASSWORD_ADMINS when that list is set."""
    if getattr(account, "role_code", None) != "R01":
        return False
    allowed = {e.strip().lower() for e in settings.PASSWORD_ADMINS.split(",") if e.strip()}
    return not allowed or (account.email or "").lower() in allowed


async def set_staff_password(db, *, user_id: int, actor, password: str, ip: str | None, user_agent: str | None) -> None:
    if not is_password_admin(actor):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only the IT super admin can set a password for someone.")
    if len(password) < settings.PASSWORD_MIN_LENGTH:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST,
                            detail=f"Use at least {settings.PASSWORD_MIN_LENGTH} characters.")
    account = await get_staff(db, user_id)
    now_ts = _now()
    account.password_hash = hash_password(password)
    account.must_change_password = False
    account.password_changed_at = now_ts
    account.failed_login_count = 0
    account.locked_until = None
    account.updated_at = now_ts
    await db.execute(
        sql_update(SessionModel)
        .where(SessionModel.user_id == user_id, SessionModel.revoked_at.is_(None))
        .values(revoked_at=now_ts, revoked_reason="password_set_by_it")
    )
    await db.commit()
    await write_audit(user_id=actor.user_id, action_type="staff_password_set", entity_type="account",
                      entity_id=str(account.user_id), ip_address=ip, user_agent=user_agent,
                      extra_metadata={"by": "it_super_admin"})
