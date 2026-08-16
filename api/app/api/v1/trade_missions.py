from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.api.deps import get_client_ip, require_privilege
from app.models import Account
from app.schemas import (
    TradeMissionCreate,
    TradeMissionUpdate,
    AdminTradeMission,
    PublicTradeMissionSummary,
    PublicTradeMissionDetail,
    RegisterInterestRequest,
    RegisterInterestResponse,
)
from app.services import trade_missions as svc


admin_router = APIRouter(
    prefix="/content/trade-missions", tags=["trade-missions-admin"]
)
public_router = APIRouter(
    prefix="/public/trade-missions", tags=["trade-missions-public"]
)


@admin_router.get("", response_model=list[AdminTradeMission])
async def admin_list(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("trade_mission_manage")),
):
    items = await svc.list_admin(apex_db)
    return [AdminTradeMission.model_validate(i) for i in items]


@admin_router.post("", response_model=AdminTradeMission)
async def admin_create(
    payload: TradeMissionCreate,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("trade_mission_manage")),
):
    m = await svc.create(apex_db, payload, actor_id=actor.user_id)
    return AdminTradeMission.model_validate(m)


@admin_router.patch("/{mission_id}", response_model=AdminTradeMission)
async def admin_update(
    mission_id: int,
    payload: TradeMissionUpdate,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("trade_mission_manage")),
):
    m = await svc.update(apex_db, mission_id, payload)
    return AdminTradeMission.model_validate(m)


@admin_router.delete("/{mission_id}", status_code=204)
async def admin_delete(
    mission_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("trade_mission_manage")),
):
    await svc.delete(apex_db, mission_id)


# ---------- Public ----------


@public_router.get("", response_model=list[PublicTradeMissionSummary])
async def public_list(
    status: str | None = None,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    items = await svc.list_public(apex_db, status=status)
    return [
        PublicTradeMissionSummary.model_validate(i, from_attributes=True) for i in items
    ]


@public_router.get("/{slug}", response_model=PublicTradeMissionDetail)
async def public_detail(slug: str, apex_db: AsyncSession = Depends(get_apex_db)):
    m = await svc.get_mission_by_slug(apex_db, slug)
    if not m.is_publicly_visible:
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Trade mission not found")
    return PublicTradeMissionDetail.model_validate(m, from_attributes=True)


@public_router.post(
    "/{slug}/register-interest", response_model=RegisterInterestResponse
)
async def public_register(
    slug: str,
    payload: RegisterInterestRequest,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    result = await svc.register_interest(
        apex_db,
        slug=slug,
        payload=payload,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return RegisterInterestResponse(**result)


@admin_router.get("/{mission_id}/registrations")
async def admin_registrations(
    mission_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("trade_mission_manage")),
):
    rows = await svc.list_registrations(apex_db, mission_id)
    return [r for r in rows]  # or a Pydantic schema if you prefer
