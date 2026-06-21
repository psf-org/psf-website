from datetime import datetime
from sqlalchemy import String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from app.db.base import Base


class Privilege(Base):
    __tablename__ = "privileges"

    privilege_id: Mapped[int] = mapped_column(primary_key=True)
    privilege_name: Mapped[str] = mapped_column(
        String(100), unique=True, nullable=False
    )
    privilege_description: Mapped[str] = mapped_column(String, default="")
    category: Mapped[str] = mapped_column(String(50), default="general")
    is_system_privilege: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class RolePrivilege(Base):
    __tablename__ = "role_privileges"

    rp_id: Mapped[int] = mapped_column(primary_key=True)
    role_code: Mapped[str] = mapped_column(
        String(5), ForeignKey("roles.role_code"), nullable=False
    )
    privilege_id: Mapped[int] = mapped_column(
        ForeignKey("privileges.privilege_id"), nullable=False
    )
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    granted_by_user_id: Mapped[int | None] = mapped_column(
        ForeignKey("accounts.user_id")
    )
