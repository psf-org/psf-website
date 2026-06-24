from datetime import datetime
from ipaddress import IPv4Address, IPv6Address

from pydantic import BaseModel, field_validator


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

    @field_validator("ip_address", mode="before")
    @classmethod
    def stringify_ip(cls, v):
        if v is None:
            return None
        if isinstance(v, (IPv4Address, IPv6Address)):
            return str(v)
        return v

    model_config = {"from_attributes": True}


class AuditListResponse(BaseModel):
    items: list[AuditLogItem]
    total: int
    page: int
    size: int
    pages: int


class AuditActionsResponse(BaseModel):
    actions: list[str]
