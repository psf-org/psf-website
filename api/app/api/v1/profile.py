from fastapi import APIRouter, Depends, Request, UploadFile, File, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.deps import get_current_user, get_client_ip
from app.models import Account
from app.schemas import (
    ProfileResponse,
    ProfileUpdate,
    AccountsInfoPublic,
    EmploymentTimelineEntry,
    AvatarUploadResponse,
)
from app.services.profile import get_profile_data, update_profile, set_avatar
from app.services.avatar import process_avatar, AvatarException, ALLOWED_MIME

router = APIRouter(prefix="/profile", tags=["profile"])


def _build_response(account, info, timeline) -> ProfileResponse:
    return ProfileResponse(
        user_id=account.user_id,
        username=account.username,
        email=account.email,
        role_code=account.role_code,
        department_code=account.department_code,
        position_code=account.position_code,
        status=account.status,
        firstname=account.firstname,
        lastname=account.lastname,
        full_name=account.full_name,
        gender=account.gender,
        telephone=account.telephone,
        biography=account.biography,
        preferred_locale=account.preferred_locale,
        profile_photo_path=account.profile_photo_path,
        join_date=account.join_date,
        last_login_at=account.last_login_at,
        must_change_password=account.must_change_password,
        info=AccountsInfoPublic.model_validate(info) if info else None,
        timeline=[EmploymentTimelineEntry.model_validate(t) for t in timeline],
    )


@router.get("/me", response_model=ProfileResponse)
async def get_my_profile(
    db: AsyncSession = Depends(get_db),
    account: Account = Depends(get_current_user),
):
    acc, info, timeline = await get_profile_data(db, account.user_id)
    return _build_response(acc, info, timeline)


@router.patch("/me", response_model=ProfileResponse)
async def patch_my_profile(
    payload: ProfileUpdate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    account: Account = Depends(get_current_user),
):
    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")

    updates = payload.model_dump(exclude_unset=True, exclude={"info"})
    info_updates = payload.info.model_dump(exclude_unset=True) if payload.info else None

    await update_profile(
        db, account, updates=updates, info_updates=info_updates, ip=ip, user_agent=ua
    )

    acc, info, timeline = await get_profile_data(db, account.user_id)
    return _build_response(acc, info, timeline)


@router.post("/me/avatar", response_model=AvatarUploadResponse)
async def upload_my_avatar(
    request: Request,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    account: Account = Depends(get_current_user),
):
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content-type. Allowed: {', '.join(sorted(ALLOWED_MIME))}",
        )

    file_bytes = await file.read()

    try:
        public_path, width, height, size_bytes = process_avatar(
            file_bytes, account.user_id
        )
    except AvatarException as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    ip = get_client_ip(request)
    ua = request.headers.get("user-agent")
    await set_avatar(
        db,
        account,
        avatar_path=public_path,
        width=width,
        height=height,
        size_bytes=size_bytes,
        ip=ip,
        user_agent=ua,
    )

    return AvatarUploadResponse(
        profile_photo_path=public_path,
        width_px=width,
        height_px=height,
        file_size_bytes=size_bytes,
    )


@router.get("/me/timeline", response_model=list[EmploymentTimelineEntry])
async def get_my_timeline(
    db: AsyncSession = Depends(get_db),
    account: Account = Depends(get_current_user),
):
    _, _, timeline = await get_profile_data(db, account.user_id)
    return [EmploymentTimelineEntry.model_validate(t) for t in timeline]
