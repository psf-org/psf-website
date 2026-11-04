from app.modules.rbac.dependencies import (
    ClientIP,
    CurrentUser,
    get_client_ip,
    get_current_user,
    require_any_privilege,
    require_privilege,
    require_role,
)
from app.modules.rbac.service import get_user_privileges

__all__ = [
    "ClientIP",
    "CurrentUser",
    "get_client_ip",
    "get_current_user",
    "get_user_privileges",
    "require_any_privilege",
    "require_privilege",
    "require_role",
]
