from datetime import date, datetime, time, timezone
from sqlalchemy import select, func, and_, distinct
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import aliased

from app.models import AuditLog, Account


async def list_audit_logs(
    db: AsyncSession,
    *,
    action_type: str | None = None,
    user_id: int | None = None,
    entity_type: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: int = 1,
    size: int = 25,
) -> tuple[list, int]:
    filters = []
    if action_type:
        filters.append(AuditLog.action_type == action_type)
    if user_id is not None:
        filters.append(AuditLog.user_id == user_id)
    if entity_type:
        filters.append(AuditLog.entity_type == entity_type)
    if date_from:
        filters.append(
            AuditLog.occurred_at
            >= datetime.combine(date_from, time.min, tzinfo=timezone.utc)
        )
    if date_to:
        filters.append(
            AuditLog.occurred_at
            < datetime.combine(date_to, time.max, tzinfo=timezone.utc)
        )

    actor = aliased(Account)

    base = select(AuditLog, actor.username, actor.firstname, actor.lastname).outerjoin(
        actor, actor.user_id == AuditLog.user_id
    )
    if filters:
        base = base.where(and_(*filters))

    count_stmt = select(func.count(AuditLog.log_id))
    if filters:
        count_stmt = count_stmt.where(and_(*filters))
    total = (await db.execute(count_stmt)).scalar_one()

    rows = (
        await db.execute(
            base.order_by(AuditLog.log_id.desc()).offset((page - 1) * size).limit(size)
        )
    ).all()

    enriched = []
    for log, username, firstname, lastname in rows:
        enriched.append(
            {
                "log": log,
                "actor_username": username,
                "actor_full_name": f"{firstname or ''} {lastname or ''}".strip()
                or None,
            }
        )
    return enriched, total


async def list_distinct_actions(db: AsyncSession) -> list[str]:
    rows = (
        (
            await db.execute(
                select(distinct(AuditLog.action_type)).order_by(AuditLog.action_type)
            )
        )
        .scalars()
        .all()
    )
    return list(rows)
