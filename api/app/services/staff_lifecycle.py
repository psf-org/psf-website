"""Staff lifecycle: join date, resignation, rotation — with correct
employment_timeline chaining. All change_reason values conform to the DB
constraint chk_timeline_reason:
  hired, promotion, transfer, demotion, rotation,
  contract_end, retirement, termination, resignation, other
"""

from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.people import AccessChange
from app.models import Account, EmploymentTimeline, Position, Session as SessionModel
from app.services.timeline_text import friendly_note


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
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Staff not found"
        )
    return acc


# ---------------------------------------------------------------------------
# CHANGE JOIN DATE — drives seniority + aligns the first timeline row
# ---------------------------------------------------------------------------
async def change_join_date(
    db: AsyncSession,
    *,
    user_id: int,
    new_join_date: date,
    actor_id: int,
    backfill_first_timeline: bool = True,
) -> Account:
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
        if earliest and (
            earliest.ended_at is None or new_join_date <= earliest.ended_at
        ):
            earliest.started_at = new_join_date
            if earliest.change_reason not in VALID_REASONS:
                earliest.change_reason = "hired"

    await db.commit()
    await db.refresh(acc)
    return acc


# ---------------------------------------------------------------------------
# RESIGN / DEPART — close timeline, hide publicly, optionally deactivate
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
    if reason not in VALID_REASONS:
        reason = "resignation"

    acc = await _get(db, user_id)
    today = end_date or date.today()
    now_ts = _now()

    await db.execute(
        sql_update(EmploymentTimeline)
        .where(
            EmploymentTimeline.user_id == user_id,
            EmploymentTimeline.ended_at.is_(None),
        )
        .values(ended_at=today, change_reason=reason)
    )

    acc.is_public_visible = False
    acc.updated_at = now_ts

    if deactivate_account:
        acc.status = "inactive"
        acc.deactivated_at = now_ts
        acc.deactivated_by_user_id = actor_id
        acc.deactivation_reason = reason
        await db.execute(
            sql_update(SessionModel)
            .where(SessionModel.user_id == user_id, SessionModel.revoked_at.is_(None))
            .values(revoked_at=now_ts, revoked_reason="staff_resigned")
        )

    await db.commit()
    await db.refresh(acc)
    return acc


# ---------------------------------------------------------------------------
# ROTATE / REASSIGN — close current seat, open the new one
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
    if reason not in VALID_REASONS:
        reason = "rotation"

    acc = await _get(db, user_id)
    start = start_date or date.today()

    new_pos = position_code or acc.position_code
    new_dept = department_code or acc.department_code
    new_role = role_code or acc.role_code

    if (
        new_pos == acc.position_code
        and new_dept == acc.department_code
        and new_role == acc.role_code
    ):
        return acc

    # GUIDE-029: one person per single seat (Board offices, CEO, Deputy, Executive, Directors). Taking the seat ends
    # the previous holder's mandate on the start day, so two people never hold it over the same dates.
    if new_pos and new_pos != acc.position_code:
        from app.services.leadership import is_single_seat
        pos = (await db.execute(select(Position).where(Position.position_code == new_pos))).scalar_one_or_none()
        if is_single_seat(new_pos, pos.leadership_tier if pos else None):
            others = (await db.execute(select(EmploymentTimeline, Account).join(
                Account, Account.user_id == EmploymentTimeline.user_id).where(
                EmploymentTimeline.position_code == new_pos, EmploymentTimeline.ended_at.is_(None),
                EmploymentTimeline.user_id != user_id))).all()
            for row, holder in others:
                if row.started_at and row.started_at >= start:
                    raise HTTPException(status.HTTP_409_CONFLICT, detail=(
                        f"{holder.firstname} {holder.lastname} holds this seat since {row.started_at:%d %b %Y}. "
                        f"Choose a start date after that, or end their mandate first."))
                row.ended_at = start
                row.change_reason = "other"

    await db.execute(
        sql_update(EmploymentTimeline)
        .where(
            EmploymentTimeline.user_id == user_id,
            EmploymentTimeline.ended_at.is_(None),
        )
        .values(ended_at=start)
    )

    db.add(
        EmploymentTimeline(
            user_id=user_id,
            position_code=new_pos,
            department_code=new_dept,
            role_code=new_role,
            started_at=start,
            change_reason=reason,
            notes=friendly_note(reason),
            is_visible_on_profile=True,
            created_by_user_id=actor_id,
            created_at=_now(),
        )
    )

    acc.position_code = new_pos
    acc.department_code = new_dept
    if new_role != acc.role_code:
        db.add(AccessChange(user_id=acc.user_id, actor_user_id=actor_id, action="role_changed",
                            old_value=acc.role_code, new_value=new_role, reason="Staff rotation"))
    acc.role_code = new_role
    acc.updated_at = _now()

    await db.commit()
    await db.refresh(acc)
    return acc
