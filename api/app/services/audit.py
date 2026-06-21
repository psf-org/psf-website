from datetime import datetime, timezone

from app.core.logging import log
from app.db.session import AsyncSessionLocal
from app.models import AuditLog


async def write_audit(
    db=None,
    *,
    user_id: int | None,
    action_type: str,
    entity_type: str,
    entity_id: str | None = None,
    before_state: dict | None = None,
    after_state: dict | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
    session_id: int | None = None,
    extra_metadata: dict | None = None,
) -> None:
    try:
        async with AsyncSessionLocal() as audit_db:
            entry = AuditLog(
                user_id=user_id,
                action_type=action_type,
                entity_type=entity_type,
                entity_id=entity_id,
                before_state=before_state,
                after_state=after_state,
                ip_address=ip_address,
                user_agent=user_agent,
                session_id=session_id,
                extra_metadata=extra_metadata or {},
                occurred_at=datetime.now(timezone.utc),
            )
            audit_db.add(entry)
            await audit_db.commit()
    except Exception as e:
        log.error(
            "audit.write_failed", error=str(e), action_type=action_type, user_id=user_id
        )
