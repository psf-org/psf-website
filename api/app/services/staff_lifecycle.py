"""Staff lifecycle: join date, resignation, rotation — with correct
employment_timeline chaining. All change_reason values conform to the
DB check constraint:
  hired, promotion, transfer, demotion, rotation,
  contract_end, retirement, termination, resignation, other
"""

from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Account, EmploymentTimeline, Session as SessionModel


VALID_REASONS = {
    "hired",
    "promotion",
    "transfer",
    "demotion",
    "rotation",
    "contract_end",
    "retirement",
    "termination",
    "resignation",
    "other",
}


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def _get(db: AsyncSession, user_id: int) -> Account:
    acc = (
        await db.execute(select(Account).where(Account.user_id == user_id))
    ).scalar_one_or_none()
    if acc is None:
        raise HTTPException(status_code=404, detail="Staff not found")
    return acc


# ---------------------------------------------------------------------------
# CHANGE JOIN DATE  (drives rotation seniority + first timeline row)
# ---------------------------------------------------------------------------
async def change_join_date(
    db: AsyncSession,
    *,
    user_id: int,
    new_join_date: date,
    actor_id: int,
    backfill_first_timeline: bool = True,
) -> Account:
    """Set the official join date. Optionally align the earliest timeline
    row's started_at so the person's history begins at the right date."""
    acc = await _get(db, user_id)
    acc.join_date = new_join_date
    acc.updated_at = _now()

    if backfill_first_timeline:
        earliest = (
            await db.execute(
                select(EmploymentTimeline)
                .where(EmploymentTimeline.user_id == user_id)
                .order_by(EmploymentTimeline.started_at.asc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if earliest and (not earliest.ended_at or new_join_date <= earliest.ended_at):
            earliest.started_at = new_join_date
            if earliest.change_reason not in VALID_REASONS:
                earliest.change_reason = "hired"

    await db.commit()
    await db.refresh(acc)
    return acc


# ---------------------------------------------------------------------------
# RESIGN / DEPART  (frees the seat, moves person to history, hides publicly)
# ---------------------------------------------------------------------------
async def resign_staff(
    db: AsyncSession,
    *,
    user_id: int,
    actor_id: int,
    end_date: date | None = None,
    reason: str = "resignation",
    deactivate_account: bool = True,
) -> Account:
    """Person leaves. Their open timeline row is closed, they're hidden from
    public pages (seat frees for a successor), and — by default — the account
    is deactivated. No 'position open' is ever shown; the seat simply has no
    current holder until someone new is assigned."""
    if reason not in VALID_REASONS:
        reason = "resignation"

    acc = await _get(db, user_id)
    today = end_date or date.today()
    now_ts = _now()

    # Close any open timeline rows
    await db.execute(
        sql_update(EmploymentTimeline)
        .where(
            EmploymentTimeline.user_id == user_id,
            EmploymentTimeline.ended_at.is_(None),
        )
        .values(ended_at=today, change_reason=reason)
    )

    # Hide from public leadership pages
    acc.is_public_visible = False
    acc.updated_at = now_ts

    if deactivate_account:
        acc.status = "inactive"
        acc.deactivated_at = now_ts
        acc.deactivated_by_user_id = actor_id
        acc.deactivation_reason = reason
        # Revoke sessions
        await db.execute(
            sql_update(SessionModel)
            .where(SessionModel.user_id == user_id, SessionModel.revoked_at.is_(None))
            .values(revoked_at=now_ts, revoked_reason="staff_resigned")
        )

    await db.commit()
    await db.refresh(acc)
    return acc


# ---------------------------------------------------------------------------
# ROTATE / REASSIGN  (move to a new seat; old seat closes, new one opens)
# ---------------------------------------------------------------------------
async def rotate_staff(
    db: AsyncSession,
    *,
    user_id: int,
    position_code: str | None = None,
    department_code: str | None = None,
    role_code: str | None = None,
    actor_id: int,
    reason: str = "rotation",
    start_date: date | None = None,
) -> Account:
    """Move someone to a new position/department/role. Closes the current
    timeline row and opens a new one starting today (or start_date)."""
    if reason not in VALID_REASONS:
        reason = "rotation"

    acc = await _get(db, user_id)
    start = start_date or date.today()

    new_pos = position_code or acc.position_code
    new_dept = department_code or acc.department_code
    new_role = role_code or acc.role_code

    changed = (
        new_pos != acc.position_code
        or new_dept != acc.department_code
        or new_role != acc.role_code
    )
    if not changed:
        return acc

    # Close open rows
    await db.execute(
        sql_update(EmploymentTimeline)
        .where(
            EmploymentTimeline.user_id == user_id,
            EmploymentTimeline.ended_at.is_(None),
        )
        .values(ended_at=start)
    )

    # Open new row
    db.add(
        EmploymentTimeline(
            user_id=user_id,
            position_code=new_pos,
            department_code=new_dept,
            role_code=new_role,
            started_at=start,
            change_reason=reason,
            notes=f"Rotation/reassignment by user_id {actor_id}",
            is_visible_on_profile=True,
            created_by_user_id=actor_id,
            created_at=_now(),
        )
    )

    # Apply to the live account
    acc.position_code = new_pos
    acc.department_code = new_dept
    acc.role_code = new_role
    acc.updated_at = _now()

    await db.commit()
    await db.refresh(acc)
    return acc
