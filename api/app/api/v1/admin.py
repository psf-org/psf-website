from fastapi import APIRouter, Depends, Request
from app.api.deps import require_privilege, require_role
from app.models import Account

router = APIRouter(prefix="/admin", tags=["admin"])


@router.get("/ping")
async def admin_ping(
    request: Request,
    account: Account = Depends(require_privilege("user_manage")),
):
    return {
        "ok": True,
        "from": account.username,
        "role": account.role_code,
        "your_privileges": sorted(request.state.user_privileges),
    }


@router.get("/super-only")
async def super_only(account: Account = Depends(require_role("R01"))):
    return {
        "ok": True,
        "message": "Only super_admin sees this",
        "from": account.username,
    }
