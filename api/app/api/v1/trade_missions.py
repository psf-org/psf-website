from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, require_privilege
from app.db.apex_session import get_apex_db
from app.models import Account
from app.schemas.trade_missions import (
    AdminRegistration,
    AdminTradeMission,
    PublicTradeMissionDetail,
    PublicTradeMissionSummary,
    RegisterInterestRequest,
    RegisterInterestResponse,
    RegistrationStatusUpdate,
    TradeMissionCreate,
    TradeMissionUpdate,
)
from app.services import trade_missions as svc

admin_router = APIRouter(prefix="/content/trade-missions", tags=["trade-missions-admin"])
public_router = APIRouter(prefix="/public/trade-missions", tags=["trade-missions-public"])
CanManage = require_privilege("trade_mission_manage")


def _admin(m, counts: dict[int, int]) -> AdminTradeMission:
    out = AdminTradeMission.model_validate(m)
    out.registration_count = counts.get(m.mission_id, 0)
    return out


def _detail(m, *, private: bool) -> PublicTradeMissionDetail:
    out = PublicTradeMissionDetail.model_validate(m)
    out.accepts_registrations = svc.accepts_registrations(m)
    out.is_private = private
    return out


@admin_router.get("", response_model=list[AdminTradeMission])
async def admin_list(apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    counts = await svc.registration_counts(apex_db)
    return [_admin(m, counts) for m in await svc.list_admin(apex_db)]


@admin_router.post("", response_model=AdminTradeMission, status_code=201)
async def admin_create(payload: TradeMissionCreate, apex_db: AsyncSession = Depends(get_apex_db),
                       actor: Account = Depends(CanManage)):
    return _admin(await svc.create(apex_db, payload, actor_id=actor.user_id), {})


@admin_router.patch("/{mission_id}", response_model=AdminTradeMission)
async def admin_update(mission_id: int, payload: TradeMissionUpdate, apex_db: AsyncSession = Depends(get_apex_db),
                       actor: Account = Depends(CanManage)):
    m = await svc.update_mission(apex_db, mission_id, payload)
    return _admin(m, await svc.registration_counts(apex_db))


@admin_router.post("/{mission_id}/share-link", response_model=AdminTradeMission)
async def admin_rotate_link(mission_id: int, apex_db: AsyncSession = Depends(get_apex_db),
                            actor: Account = Depends(CanManage)):
    m = await svc.rotate_share_token(apex_db, mission_id)
    return _admin(m, await svc.registration_counts(apex_db))


@admin_router.delete("/{mission_id}", status_code=204)
async def admin_delete(mission_id: int, apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    await svc.delete(apex_db, mission_id)


@admin_router.get("/{mission_id}/registrations", response_model=list[AdminRegistration])
async def admin_registrations(mission_id: int, apex_db: AsyncSession = Depends(get_apex_db),
                              actor: Account = Depends(CanManage)):
    return [AdminRegistration.model_validate(r) for r in await svc.list_registrations(apex_db, mission_id)]


@admin_router.patch("/{mission_id}/registrations/{registration_id}", response_model=AdminRegistration)
async def admin_registration_status(mission_id: int, registration_id: int, payload: RegistrationStatusUpdate,
                                    apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    r = await svc.set_registration_status(apex_db, mission_id, registration_id, payload.status)
    return AdminRegistration.model_validate(r)


@public_router.get("", response_model=list[PublicTradeMissionSummary])
async def public_list(status: str | None = None, apex_db: AsyncSession = Depends(get_apex_db)):
    return [PublicTradeMissionSummary.model_validate(m) for m in await svc.list_public(apex_db, status=status)]


@public_router.get("/invite/{token}", response_model=PublicTradeMissionDetail)
async def public_invite(token: str, apex_db: AsyncSession = Depends(get_apex_db)):
    m = await svc.get_by_share_token(apex_db, token)
    return _detail(m, private=m.visibility == "link")


@public_router.post("/invite/{token}/register-interest", response_model=RegisterInterestResponse)
async def public_invite_register(token: str, payload: RegisterInterestRequest, request: Request,
                                 apex_db: AsyncSession = Depends(get_apex_db)):
    m = await svc.get_by_share_token(apex_db, token)
    result = await svc.register(apex_db, m, payload, source="private_link", ip_address=get_client_ip(request),
                                user_agent=request.headers.get("user-agent"))
    return RegisterInterestResponse(**result)


@public_router.get("/{slug}", response_model=PublicTradeMissionDetail)
async def public_detail(slug: str, apex_db: AsyncSession = Depends(get_apex_db)):
    return _detail(await svc.get_public_by_slug(apex_db, slug), private=False)


@public_router.post("/{slug}/register-interest", response_model=RegisterInterestResponse)
async def public_register(slug: str, payload: RegisterInterestRequest, request: Request,
                          apex_db: AsyncSession = Depends(get_apex_db)):
    m = await svc.get_public_by_slug(apex_db, slug)
    result = await svc.register(apex_db, m, payload, source="website", ip_address=get_client_ip(request),
                                user_agent=request.headers.get("user-agent"))
    return RegisterInterestResponse(**result)
