import secrets
import string
from datetime import datetime, date, timezone
from sqlalchemy import select, func, update, or_, and_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException, status

from app.models import Account, EmploymentTimeline, Session as SessionModel
from app.services.password import hash_password
from app.services.audit import write_audit


def _now() -> datetime:
    return datetime.now(timezone.utc)


def generate_temp_password(length: int = 16) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
    while True:
        pwd = "".join(secrets.choice(alphabet) for _ in range(length))
        if (
            any(c.islower() for c in pwd)
            and any(c.isupper() for c in pwd)
            and any(c.isdigit() for c in pwd)
        ):
            return pwd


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
                    Account.email == payload.email, Account.username == payload.username
                )
            )
        )
    ).scalar_one_or_none()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Username or email already in use",
        )

    raw_password = payload.initial_password or generate_temp_password()

    account = Account(
        username=payload.username,
        firstname=payload.firstname,
        lastname=payload.lastname,
        gender=payload.gender,
        email=payload.email,
        telephone=payload.telephone,
        role_code=payload.role_code,
        department_code=payload.department_code,
        position_code=payload.position_code,
        status="active",
        password_hash=hash_password(raw_password),
        must_change_password=True,
        join_date=payload.join_date,
        preferred_locale="en",
        is_public_visible=False,
        ai_indexable=False,
        failed_login_count=0,
    )
    db.add(account)
    await db.flush()

    timeline = EmploymentTimeline(
        user_id=account.user_id,
        position_code=payload.position_code,
        department_code=payload.department_code,
        role_code=payload.role_code,
        started_at=payload.join_date,
        change_reason="hired",
        notes="Initial assignment on creation",
        is_visible_on_profile=True,
        created_by_user_id=actor_id,
    )
    db.add(timeline)

    await db.commit()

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
        latest = (
            await db.execute(
                select(EmploymentTimeline)
                .where(
                    EmploymentTimeline.user_id == account.user_id,
                    EmploymentTimeline.ended_at.is_(None),
                )
                .order_by(EmploymentTimeline.started_at.desc())
                .limit(1)
            )
        ).scalar_one_or_none()

        today = date.today()
        if latest:
            latest.ended_at = today

        new_timeline = EmploymentTimeline(
            user_id=account.user_id,
            position_code=updates.get("position_code", account.position_code),
            department_code=updates.get("department_code", account.department_code),
            role_code=updates.get("role_code", account.role_code),
            started_at=today,
            change_reason="updated",
            notes=f"Updated by user_id {actor_id}",
            is_visible_on_profile=True,
            created_by_user_id=actor_id,
        )
        db.add(new_timeline)

    for k, v in updates.items():
        setattr(account, k, v)

    await db.commit()

    after = {k: getattr(account, k) for k in updates.keys()}
    await write_audit(
        user_id=actor_id,
        action_type="staff_updated",
        entity_type="account",
        entity_id=str(account.user_id),
        before_state={k: str(v) for k, v in before.items()},
        after_state={k: str(v) for k, v in after.items()},
        ip_address=ip,
        user_agent=user_agent,
    )

    return account


async def deactivate_staff(
    db: AsyncSession,
    *,
    user_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> Account:
    account = await get_staff(db, user_id)
    if account.user_id == actor_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot deactivate yourself"
        )

    before_status = account.status
    account.status = "inactive"

    await db.execute(
        update(SessionModel)
        .where(SessionModel.user_id == user_id, SessionModel.revoked_at.is_(None))
        .values(revoked_at=_now(), revoked_reason="staff_deactivated")
    )

    latest = (
        await db.execute(
            select(EmploymentTimeline)
            .where(
                EmploymentTimeline.user_id == account.user_id,
                EmploymentTimeline.ended_at.is_(None),
            )
            .order_by(EmploymentTimeline.started_at.desc())
            .limit(1)
        )
    ).scalar_one_or_none()
    if latest:
        latest.ended_at = date.today()

    await db.commit()

    await write_audit(
        user_id=actor_id,
        action_type="staff_deactivated",
        entity_type="account",
        entity_id=str(account.user_id),
        before_state={"status": before_status},
        after_state={"status": "inactive"},
        ip_address=ip,
        user_agent=user_agent,
    )

    return account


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
    account.status = "active"
    account.locked_until = None
    account.failed_login_count = 0

    await db.commit()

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


async def reset_staff_password(
    db: AsyncSession,
    *,
    user_id: int,
    actor_id: int,
    ip: str | None,
    user_agent: str | None,
) -> str:
    account = await get_staff(db, user_id)
    new_password = generate_temp_password()
    account.password_hash = hash_password(new_password)
    account.must_change_password = True
    account.failed_login_count = 0
    account.locked_until = None
    account.password_changed_at = _now()

    await db.execute(
        update(SessionModel)
        .where(SessionModel.user_id == user_id, SessionModel.revoked_at.is_(None))
        .values(revoked_at=_now(), revoked_reason="password_reset_by_admin")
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
