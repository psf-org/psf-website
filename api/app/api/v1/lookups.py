from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.api.deps import get_current_user
from app.models import Account

router = APIRouter(prefix="/lookups", tags=["lookups"])


def _pretty(value: str | None) -> str:
    """finance_manager -> Finance Manager"""
    if not value:
        return ""
    return " ".join(w.capitalize() for w in value.replace("_", " ").split())


@router.get("")
async def all_lookups(
    db: AsyncSession = Depends(get_db),
    actor: Account = Depends(get_current_user),
):
    """Every role, department, and position with human names.
    Any signed-in staff member may read this — it is reference data, no PII."""

    roles = (
        await db.execute(
            text("SELECT role_code, role_name FROM roles ORDER BY role_code")
        )
    ).all()

    departments = (
        await db.execute(
            text(
                "SELECT department_code, department_name, department_acronym "
                "FROM departments WHERE is_active = true "
                "ORDER BY display_order, department_name"
            )
        )
    ).all()

    positions = (
        await db.execute(
            text(
                "SELECT position_code, position_name, position_acronym, "
                "hierarchy_level, display_order FROM positions "
                "WHERE position_status = 'Active' "
                "ORDER BY hierarchy_level, display_order, position_name"
            )
        )
    ).all()

    return {
        "roles": [{"code": r[0], "name": r[1], "label": _pretty(r[1])} for r in roles],
        "departments": [
            {"code": d[0], "name": d[1], "acronym": d[2]} for d in departments
        ],
        "positions": [
            {
                "code": p[0],
                "name": p[1],
                "acronym": p[2],
                "hierarchy_level": p[3],
                "display_order": p[4],
            }
            for p in positions
        ],
    }
