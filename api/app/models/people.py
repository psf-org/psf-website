from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import BigInteger, Boolean, Date, DateTime, ForeignKey, Integer, Numeric, SmallInteger, String, Text, func
from sqlalchemy.dialects.postgresql import ARRAY, CITEXT, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base

_TS = dict(server_default=func.now(), nullable=False)
_USER = "accounts.user_id"


def _user_fk(**kw):
    return mapped_column(BigInteger, ForeignKey(_USER, ondelete="SET NULL"), **kw)


class StaffEducation(Base):
    __tablename__ = "staff_education"
    education_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(_USER, ondelete="CASCADE"))
    level: Mapped[str] = mapped_column(String(20))
    field_of_study: Mapped[str] = mapped_column(String(200))
    institution: Mapped[str] = mapped_column(String(200))
    start_year: Mapped[int | None] = mapped_column(SmallInteger)
    end_year: Mapped[int | None] = mapped_column(SmallInteger)
    status: Mapped[str] = mapped_column(String(10), default="completed")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class UserRoleGrant(Base):
    __tablename__ = "user_role_grants"
    grant_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(_USER, ondelete="CASCADE"))
    role_code: Mapped[str] = mapped_column(String(5), ForeignKey("roles.role_code", ondelete="CASCADE"))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reason: Mapped[str] = mapped_column(Text)
    granted_by_user_id: Mapped[int | None] = _user_fk()
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_by_user_id: Mapped[int | None] = _user_fk()
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class UserPrivilege(Base):
    __tablename__ = "user_privileges"
    user_privilege_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(_USER, ondelete="CASCADE"))
    privilege_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("privileges.privilege_id", ondelete="CASCADE"))
    effect: Mapped[str] = mapped_column(String(6), default="grant")
    scope: Mapped[str] = mapped_column(String(10), default="all")
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reason: Mapped[str] = mapped_column(Text)
    granted_by_user_id: Mapped[int | None] = _user_fk()
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    revoked_by_user_id: Mapped[int | None] = _user_fk()
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class AccessChange(Base):
    __tablename__ = "access_changes"
    change_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey(_USER, ondelete="CASCADE"))
    role_code: Mapped[str | None] = mapped_column(String(5))
    actor_user_id: Mapped[int | None] = _user_fk()
    action: Mapped[str] = mapped_column(String(30))
    privilege_name: Mapped[str | None] = mapped_column(String(100))
    old_value: Mapped[str | None] = mapped_column(String(200))
    new_value: Mapped[str | None] = mapped_column(String(200))
    reason: Mapped[str | None] = mapped_column(Text)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class RoleMenu(Base):
    __tablename__ = "role_menus"
    role_code: Mapped[str] = mapped_column(String(5), ForeignKey("roles.role_code", ondelete="CASCADE"), primary_key=True)
    menu_key: Mapped[str] = mapped_column(String(60), primary_key=True)
    visible: Mapped[bool] = mapped_column(Boolean)
    updated_by_user_id: Mapped[int | None] = _user_fk()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class CardTemplate(Base):
    __tablename__ = "card_templates"
    template_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    layout: Mapped[dict] = mapped_column(JSONB)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
    created_by_user_id: Mapped[int | None] = _user_fk()
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class EmploymentCard(Base):
    __tablename__ = "employment_cards"
    card_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(_USER, ondelete="CASCADE"))
    card_number: Mapped[str] = mapped_column(String(20), unique=True)
    template_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("card_templates.template_id", ondelete="SET NULL"))
    issued_on: Mapped[date] = mapped_column(Date)
    expires_on: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(10), default="active")
    verify_token: Mapped[str] = mapped_column(String(40), unique=True)
    issued_by_user_id: Mapped[int | None] = _user_fk()
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    notes: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class BusinessCard(Base):
    __tablename__ = "business_cards"
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(_USER, ondelete="CASCADE"), primary_key=True)
    slug: Mapped[str] = mapped_column(String(80), unique=True)
    headline: Mapped[str | None] = mapped_column(String(150))
    about: Mapped[str] = mapped_column(Text, default="")
    phone: Mapped[str | None] = mapped_column(String(20))
    email: Mapped[str | None] = mapped_column(CITEXT)
    show_phone: Mapped[bool] = mapped_column(Boolean, default=True)
    show_email: Mapped[bool] = mapped_column(Boolean, default=True)
    whatsapp: Mapped[str | None] = mapped_column(String(20))
    linkedin_url: Mapped[str | None] = mapped_column(String(300))
    x_handle: Mapped[str | None] = mapped_column(String(30))
    website_url: Mapped[str | None] = mapped_column(String(300))
    theme: Mapped[str] = mapped_column(String(10), default="green")
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    view_count: Mapped[int] = mapped_column(Integer, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class WorkEntry(Base):
    __tablename__ = "work_entries"
    entry_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(_USER, ondelete="CASCADE"))
    department_code: Mapped[str | None] = mapped_column(String(5))
    entry_date: Mapped[date] = mapped_column(Date)
    entry_type: Mapped[str] = mapped_column(String(20))
    title: Mapped[str] = mapped_column(String(200))
    details: Mapped[str] = mapped_column(Text, default="")
    outcome: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(12), default="done")
    hours: Mapped[Decimal | None] = mapped_column(Numeric(5, 2))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class ReportTemplate(Base):
    __tablename__ = "report_templates"
    template_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    department_code: Mapped[str | None] = mapped_column(String(5), ForeignKey("departments.department_code", ondelete="CASCADE"))
    name: Mapped[str] = mapped_column(String(120))
    intro: Mapped[str] = mapped_column(Text, default="")
    sections: Mapped[list] = mapped_column(JSONB)
    period_types: Mapped[list[str]] = mapped_column(ARRAY(Text), default=lambda: ["weekly", "monthly", "quarterly", "yearly"])
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_by_user_id: Mapped[int | None] = _user_fk()
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class WorkReport(Base):
    __tablename__ = "work_reports"
    report_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    user_id: Mapped[int] = mapped_column(BigInteger, ForeignKey(_USER, ondelete="CASCADE"))
    department_code: Mapped[str | None] = mapped_column(String(5))
    template_id: Mapped[int | None] = mapped_column(BigInteger, ForeignKey("report_templates.template_id", ondelete="SET NULL"))
    period_type: Mapped[str] = mapped_column(String(10))
    period_start: Mapped[date] = mapped_column(Date)
    period_end: Mapped[date] = mapped_column(Date)
    title: Mapped[str] = mapped_column(String(200))
    content: Mapped[dict] = mapped_column(JSONB)
    status: Mapped[str] = mapped_column(String(10), default="draft")
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    reviewer_user_id: Mapped[int | None] = _user_fk()
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    review_note: Mapped[str | None] = mapped_column(Text)
    content_sha256: Mapped[str | None] = mapped_column(String(64))
    shared_to: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)


class SecurityNotice(Base):
    __tablename__ = "security_notices"
    notice_id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    title: Mapped[str] = mapped_column(String(200))
    body: Mapped[str] = mapped_column(Text)
    severity: Mapped[str] = mapped_column(String(10), default="info")
    status: Mapped[str] = mapped_column(String(12), default="open")
    created_by_user_id: Mapped[int | None] = _user_fk()
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), **_TS)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
