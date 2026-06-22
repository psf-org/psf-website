from datetime import datetime, timezone
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Account, AccountsInfo, EmploymentTimeline
from app.services.audit import write_audit


def _now() -> datetime:
    return datetime.now(timezone.utc)


async def get_profile_data(
    db: AsyncSession, user_id: int
) -> tuple[Account, AccountsInfo | None, list[EmploymentTimeline]]:
    account = (
        await db.execute(select(Account).where(Account.user_id == user_id))
    ).scalar_one()

    info = (
        await db.execute(select(AccountsInfo).where(AccountsInfo.account_id == user_id))
    ).scalar_one_or_none()

    timeline = (
        (
            await db.execute(
                select(EmploymentTimeline)
                .where(
                    EmploymentTimeline.user_id == user_id,
                    EmploymentTimeline.is_visible_on_profile.is_(True),
                )
                .order_by(EmploymentTimeline.started_at.desc())
            )
        )
        .scalars()
        .all()
    )

    return account, info, list(timeline)


async def update_profile(
    db: AsyncSession,
    account: Account,
    *,
    updates: dict,
    info_updates: dict | None,
    ip: str | None,
    user_agent: str | None,
) -> tuple[Account, AccountsInfo | None]:
    before_account = {k: getattr(account, k) for k in updates.keys()}
    for k, v in updates.items():
        setattr(account, k, v)

    info_row = (
        await db.execute(
            select(AccountsInfo).where(AccountsInfo.account_id == account.user_id)
        )
    ).scalar_one_or_none()

    before_info = {}
    after_info = {}

    if info_updates:
        if info_row is None:
            info_row = AccountsInfo(
                account_id=account.user_id,
                created_at=_now(),
                updated_at=_now(),
            )
            db.add(info_row)
            for k, v in info_updates.items():
                if v is not None:
                    setattr(info_row, k, v)
                    after_info[k] = str(v) if v is not None else None
        else:
            for k, v in info_updates.items():
                before_info[k] = getattr(info_row, k, None)
                before_info[k] = (
                    str(before_info[k]) if before_info[k] is not None else None
                )
                setattr(info_row, k, v)
                after_info[k] = str(v) if v is not None else None

    await db.commit()

    after_account = {k: getattr(account, k) for k in updates.keys()}
    await write_audit(
        user_id=account.user_id,
        action_type="profile_updated",
        entity_type="account",
        entity_id=str(account.user_id),
        before_state=(
            {
                "account": {k: str(v) for k, v in before_account.items()},
                "info": before_info,
            }
            if before_account or before_info
            else None
        ),
        after_state=(
            {
                "account": {k: str(v) for k, v in after_account.items()},
                "info": after_info,
            }
            if after_account or after_info
            else None
        ),
        ip_address=ip,
        user_agent=user_agent,
    )

    return account, info_row


async def set_avatar(
    db: AsyncSession,
    account: Account,
    *,
    avatar_path: str,
    width: int,
    height: int,
    size_bytes: int,
    ip: str | None,
    user_agent: str | None,
) -> Account:
    before = account.profile_photo_path
    account.profile_photo_path = avatar_path
    await db.commit()

    await write_audit(
        user_id=account.user_id,
        action_type="avatar_updated",
        entity_type="account",
        entity_id=str(account.user_id),
        before_state={"profile_photo_path": before},
        after_state={
            "profile_photo_path": avatar_path,
            "width": width,
            "height": height,
            "size_bytes": size_bytes,
        },
        ip_address=ip,
        user_agent=user_agent,
    )
    return account
