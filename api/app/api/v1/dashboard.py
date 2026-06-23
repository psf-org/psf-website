from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.deps import get_current_user
from app.models import Account, Department, Role, Position

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/stats")
async def stats(
    db: AsyncSession = Depends(get_db),
    account: Account = Depends(get_current_user),
):
    active_staff = (
        await db.execute(
            select(func.count(Account.user_id)).where(Account.status == "active")
        )
    ).scalar_one()
    departments = (
        await db.execute(select(func.count(Department.department_code)))
    ).scalar_one()
    roles = (await db.execute(select(func.count(Role.role_code)))).scalar_one()
    positions = (
        await db.execute(select(func.count(Position.position_code)))
    ).scalar_one()

    return {
        "active_staff": active_staff,
        "departments": departments,
        "roles": roles,
        "positions": positions,
    }
