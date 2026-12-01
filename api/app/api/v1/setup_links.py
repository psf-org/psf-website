"""Password setup links: admins create/send them, staff open them without signing in (see app/modules/setup/links.py)."""

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, Field, field_validator

from app.core.config import settings
from app.db.session import get_db
from app.models import Account
from app.modules.rbac import get_client_ip
from app.modules.rbac.dependencies import require_any_privilege
from app.modules.setup import links
from sqlalchemy.ext.asyncio import AsyncSession

admin_router = APIRouter(prefix="/admin/setup-links", tags=["setup-links"])
public_router = APIRouter(prefix="/auth/setup", tags=["setup-links"])
ADMIN = Depends(require_any_privilege("user_manage"))


class IssueIn(BaseModel):
    user_ids: list[int] = Field(min_length=1, max_length=200)
    days: int = Field(7, ge=1, le=14)
    send_sms: bool = True


@admin_router.post("")
async def issue_links(body: IssueIn, db: AsyncSession = Depends(get_db), actor: Account = ADMIN):
    out = []
    for acc in await links.accounts_by(db, user_ids=body.user_ids):
        it = await links.issue(db, acc, days=body.days, channel="sms" if body.send_sms else "manual", actor_id=actor.user_id)
        if body.send_sms:
            it.sms = await links.send(it, acc.firstname or acc.full_name, body.days)
        out.append({"user_id": it.user_id, "name": it.name, "phone": it.phone, "url": it.url, "whatsapp_url": it.whatsapp_url,
                    "expires_at": it.expires_at.isoformat(), "sms": it.sms})
    return {"items": out}


class SetIn(BaseModel):
    password: str = Field(min_length=12, max_length=255)

    @field_validator("password")
    @classmethod
    def strong(cls, v: str) -> str:
        if len(v) < settings.PASSWORD_MIN_LENGTH:
            raise ValueError(f"Password must be at least {settings.PASSWORD_MIN_LENGTH} characters")
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Use letters and at least one number")
        return v


@public_router.get("/{token}")
async def check_link(token: str, db: AsyncSession = Depends(get_db)):
    return await links.check(db, token)


@public_router.post("/{token}")
async def use_link(token: str, body: SetIn, request: Request, db: AsyncSession = Depends(get_db)):
    acc = await links.use(db, token, body.password, get_client_ip(request), request.headers.get("user-agent"))
    return {"ok": True, "email": acc.email}
