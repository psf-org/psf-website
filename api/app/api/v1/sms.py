from fastapi import APIRouter, Depends, Request, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.deps import require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    SmsCampaignListItem,
    SmsCampaignListResponse,
    SmsCampaignDetail,
    SmsRecipientItem,
    SmsCampaignCreate,
    SmsCampaignPreview,
    SmsCampaignSendRequest,
)
from app.services.sms_campaigns import (
    list_campaigns,
    get_campaign_with_recipients,
    create_campaign,
    dispatch_campaign,
    delete_campaign,
    preview_campaign,
)


router = APIRouter(prefix="/admin/sms", tags=["admin-sms"])


@router.post("/preview", response_model=SmsCampaignPreview)
async def preview(
    payload: SmsCampaignCreate,
    actor: Account = Depends(require_privilege("sms_send")),
):
    """Preview a campaign — parse phones, count segments, estimate cost. No DB write."""
    return SmsCampaignPreview.model_validate(
        preview_campaign(payload.message_body, payload.phone_numbers_raw)
    )


@router.get("", response_model=SmsCampaignListResponse)
async def list_view(
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("sms_send")),
    status: str | None = Query(None),
    q: str | None = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
):
    rows, total = await list_campaigns(
        db, status_filter=status, q=q, page=page, size=size
    )
    return SmsCampaignListResponse(
        items=[SmsCampaignListItem.model_validate(r) for r in rows],
        total=total,
    )


@router.get("/{campaign_id}", response_model=SmsCampaignDetail)
async def detail(
    campaign_id: int,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("sms_send")),
):
    c, recipients = await get_campaign_with_recipients(db, campaign_id)
    d = {col.name: getattr(c, col.name) for col in c.__table__.columns}
    d["recipients"] = [SmsRecipientItem.model_validate(r) for r in recipients]
    return SmsCampaignDetail.model_validate(d)


@router.post("", response_model=SmsCampaignDetail, status_code=201)
async def create(
    payload: SmsCampaignCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("sms_send")),
):
    campaign = await create_campaign(
        db,
        payload=payload,
        sender_user_id=actor.user_id,
        sender_name=actor.full_name,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    c, recipients = await get_campaign_with_recipients(db, campaign.campaign_id)
    d = {col.name: getattr(c, col.name) for col in c.__table__.columns}
    d["recipients"] = [SmsRecipientItem.model_validate(r) for r in recipients]
    return SmsCampaignDetail.model_validate(d)


@router.post("/{campaign_id}/send", response_model=SmsCampaignDetail)
async def send(
    campaign_id: int,
    payload: SmsCampaignSendRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("sms_send")),
):
    if not payload.confirm:
        raise HTTPException(
            status_code=400, detail="Must set confirm=true to dispatch the campaign."
        )
    await dispatch_campaign(
        db,
        campaign_id=campaign_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    c, recipients = await get_campaign_with_recipients(db, campaign_id)
    d = {col.name: getattr(c, col.name) for col in c.__table__.columns}
    d["recipients"] = [SmsRecipientItem.model_validate(r) for r in recipients]
    return SmsCampaignDetail.model_validate(d)


@router.delete("/{campaign_id}", status_code=204)
async def delete(
    campaign_id: int,
    request: Request,
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(require_privilege("sms_send")),
):
    await delete_campaign(
        db,
        campaign_id=campaign_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None
