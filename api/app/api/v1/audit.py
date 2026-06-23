from datetime import date
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.deps import require_privilege
from app.models import Account
from app.schemas import AuditLogItem, AuditListResponse, AuditActionsResponse
from app.services.audit_query import list_audit_logs, list_distinct_actions

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("/actions", response_model=AuditActionsResponse)
async def get_actions(
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("log_view")),
):
    return AuditActionsResponse(actions=await list_distinct_actions(db))


@router.get("", response_model=AuditListResponse)
async def get_audit_logs(
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("log_view")),
    action_type: str | None = None,
    user_id: int | None = None,
    entity_type: str | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(25, ge=1, le=100),
):
    enriched, total = await list_audit_logs(
        db,
        action_type=action_type,
        user_id=user_id,
        entity_type=entity_type,
        date_from=date_from,
        date_to=date_to,
        page=page,
        size=size,
    )

    items = []
    for row in enriched:
        log = row["log"]
        item = AuditLogItem.model_validate(log)
        item.actor_username = row["actor_username"]
        item.actor_full_name = row["actor_full_name"]
        items.append(item)

    return AuditListResponse(
        items=items,
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )
