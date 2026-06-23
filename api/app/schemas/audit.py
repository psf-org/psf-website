from datetime import datetime
from pydantic import BaseModel


class AuditLogItem(BaseModel):
    log_id: int
    user_id: int | None
    action_type: str
    entity_type: str
    entity_id: str | None
    before_state: dict | list | str | int | None
    after_state: dict | list | str | int | None
    ip_address: str | None
    user_agent: str | None
    session_id: int | None
    extra_metadata: dict | None
    occurred_at: datetime

    actor_username: str | None = None
    actor_full_name: str | None = None

    model_config = {"from_attributes": True}


class AuditListResponse(BaseModel):
    items: list[AuditLogItem]
    total: int
    page: int
    size: int
    pages: int


class AuditActionsResponse(BaseModel):
    actions: list[str]
