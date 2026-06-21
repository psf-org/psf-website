from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models import Privilege, RolePrivilege, Account


async def get_user_privileges(db: AsyncSession, user_id: int) -> set[str]:
    stmt = (
        select(Privilege.privilege_name)
        .join(RolePrivilege, RolePrivilege.privilege_id == Privilege.privilege_id)
        .join(Account, Account.role_code == RolePrivilege.role_code)
        .where(Account.user_id == user_id)
    )
    result = await db.execute(stmt)
    return set(result.scalars().all())
