from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, model_validator
from sqlalchemy import delete, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.engines import get_accounts_db
from app.models import Account
from app.models.people import StaffEducation
from app.services.staff_lifecycle import change_join_date
from datetime import datetime, timedelta, timezone

from app.modules.access import service as access_svc
from app.models.people import UserPrivilege
from app.modules.rbac import ClientIP, CurrentUser, get_user_privileges, require_any_privilege, require_privilege
from app.services.audit import write_audit

router = APIRouter(prefix="/people", tags=["people"])
HR = Depends(require_any_privilege("hr_access", "user_manage"))
INSIGHTS = Depends(require_privilege("hr_insights"))
CEO_POSITION = "PS01"

EmploymentType = Literal["permanent", "fixed_term", "probation", "intern", "consultant", "volunteer"]
Province = Literal["Kigali", "Northern", "Southern", "Eastern", "Western"]
Level = Literal["certificate", "a2", "a1", "bachelor", "pg_diploma", "masters", "phd", "professional"]
LEVEL_ORDER = ["certificate", "a2", "a1", "professional", "bachelor", "pg_diploma", "masters", "phd"]


class HrIn(BaseModel):
    employment_type: EmploymentType | None = None
    contract_end_date: date | None = None
    work_location: str | None = Field(None, max_length=120)
    work_province: Province | None = None
    work_district: str | None = Field(None, max_length=40)
    reports_to_user_id: int | None = Field(None, gt=0)
    join_date: date | None = None
    show_in_senior_management: bool = False
    # GUIDE-024 public profile: Staff tab (auto = only Heads of Clusters and Regional Managers), e-mail on the website,
    # and whether visitors may ask for the e-mail through the website.
    public_staff_page: Literal["auto", "show", "hide"] = "auto"
    hide_email_public: bool = False          # GUIDE-025: staff e-mails show on click unless hidden
    allow_email_request: bool = True


class JoinDateIn(BaseModel):
    join_date: date


def _check_join(d: date) -> None:
    if d > date.today() or d.year < 1999:
        raise HTTPException(status_code=422, detail="Join date must be between 1999 and today")


class EducationIn(BaseModel):
    level: Level
    field_of_study: str = Field(min_length=2, max_length=200)
    institution: str = Field(min_length=2, max_length=200)
    start_year: int | None = Field(None, ge=1950, le=2100)
    end_year: int | None = Field(None, ge=1950, le=2100)
    status: Literal["ongoing", "completed"] = "completed"

    @model_validator(mode="after")
    def _years(self):
        if self.start_year and self.end_year and self.end_year < self.start_year:
            raise ValueError("end_year must be after start_year")
        return self


def _edu(e: StaffEducation) -> dict:
    return {k: getattr(e, k) for k in ("education_id", "level", "field_of_study", "institution", "start_year", "end_year", "status")}


async def _can_view(db: AsyncSession, user: Account, user_id: int) -> None:
    if user.user_id == user_id:
        return
    if not {"hr_access", "user_manage"} & await get_user_privileges(db, user.user_id):
        raise HTTPException(status_code=403, detail="Only HR can see other people's HR record")


async def _hr_record(db: AsyncSession, user_id: int) -> dict:
    row = (await db.execute(text(
        "SELECT a.user_id, a.full_name, a.staff_code, a.employment_type, a.contract_end_date, a.work_location, "
        "a.work_province, a.work_district, a.reports_to_user_id, m.full_name AS reports_to_name, a.join_date, "
        "coalesce((a.metadata->>'show_in_senior_management')::boolean, false) AS show_in_senior_management, "
        "coalesce(a.metadata->>'public_staff_page', 'auto') AS public_staff_page, "
        "coalesce((a.metadata->>'hide_email_public')::boolean, false) AS hide_email_public, "
        "coalesce((a.metadata->>'allow_email_request')::boolean, true) AS allow_email_request, "
        "coalesce((a.metadata->>'join_date_self_set')::boolean, false) AS join_date_self_set "
        "FROM accounts a LEFT JOIN accounts m ON m.user_id = a.reports_to_user_id WHERE a.user_id = :u"
    ), {"u": user_id})).mappings().first()
    if row is None:
        raise HTTPException(status_code=404, detail="Staff member not found")
    edu = (await db.execute(select(StaffEducation).where(StaffEducation.user_id == user_id)
                            .order_by(StaffEducation.end_year.desc().nullsfirst()))).scalars().all()
    return {**dict(row), "education": [_edu(e) for e in edu]}


@router.get("/{user_id}/hr")
async def get_hr(user_id: int, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    await _can_view(db, user, user_id)
    return await _hr_record(db, user_id)


@router.put("/{user_id}/hr")
async def put_hr(user_id: int, body: HrIn, hr: Account = HR, db: AsyncSession = Depends(get_accounts_db)):
    acc = await db.get(Account, user_id)
    if acc is None:
        raise HTTPException(status_code=404, detail="Staff member not found")
    if body.reports_to_user_id:
        if body.reports_to_user_id == user_id:
            raise HTTPException(status_code=422, detail="A person cannot report to themselves")
        if await db.get(Account, body.reports_to_user_id) is None:
            raise HTTPException(status_code=422, detail="Supervisor not found")
        seen, cur = set(), body.reports_to_user_id
        while cur and cur not in seen:
            if cur == user_id:
                raise HTTPException(status_code=422, detail="This reporting line would create a loop")
            seen.add(cur)
            cur = (await db.execute(select(Account.reports_to_user_id).where(Account.user_id == cur))).scalar_one_or_none()
    data = body.model_dump()
    join, senior = data.pop("join_date"), data.pop("show_in_senior_management")
    public = {k: data.pop(k) for k in ("public_staff_page", "hide_email_public", "allow_email_request")}
    for k, v in data.items():
        setattr(acc, k, v)
    meta = dict(acc.extra_metadata or {})
    meta["show_in_senior_management"] = senior
    meta.update(public)
    acc.extra_metadata = meta
    await db.commit()
    if join and join != acc.join_date:
        _check_join(join)
        await change_join_date(db, user_id=user_id, new_join_date=join, actor_id=hr.user_id)
    return await _hr_record(db, user_id)


@router.post("/me/join-date")
async def set_my_join_date(body: JoinDateIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    acc = await db.get(Account, user.user_id)
    meta = dict(acc.extra_metadata or {})
    if meta.get("join_date_self_set"):
        raise HTTPException(status_code=409, detail="You already corrected your join date once. Ask HR for further changes.")
    _check_join(body.join_date)
    meta["join_date_self_set"] = True
    acc.extra_metadata = meta
    await db.commit()
    await change_join_date(db, user_id=user.user_id, new_join_date=body.join_date, actor_id=user.user_id)
    return await _hr_record(db, user.user_id)


async def _add_edu(db: AsyncSession, user_id: int, body: EducationIn) -> dict:
    e = StaffEducation(user_id=user_id, **body.model_dump())
    db.add(e)
    await db.commit()
    await db.refresh(e)
    return _edu(e)


async def _del_edu(db: AsyncSession, user_id: int, education_id: int) -> dict:
    res = await db.execute(delete(StaffEducation).where(StaffEducation.education_id == education_id,
                                                        StaffEducation.user_id == user_id))
    await db.commit()
    if res.rowcount == 0:
        raise HTTPException(status_code=404, detail="Education record not found")
    return {"ok": True}


async def _upd_edu(db: AsyncSession, user_id: int, education_id: int, body: EducationIn) -> dict:
    """GUIDE-031: edit a diploma line instead of deleting and adding it again."""
    e = (await db.execute(select(StaffEducation).where(StaffEducation.education_id == education_id,
                                                       StaffEducation.user_id == user_id))).scalar_one_or_none()
    if e is None:
        raise HTTPException(status_code=404, detail="Education record not found")
    for k, v in body.model_dump().items():
        setattr(e, k, v)
    await db.commit()
    await db.refresh(e)
    return _edu(e)


@router.put("/me/education/{education_id}")
async def update_my_education(education_id: int, body: EducationIn, user: CurrentUser,
                              db: AsyncSession = Depends(get_accounts_db)):
    return await _upd_edu(db, user.user_id, education_id, body)


@router.put("/{user_id}/education/{education_id}")
async def update_education(user_id: int, education_id: int, body: EducationIn, _: Account = HR,
                           db: AsyncSession = Depends(get_accounts_db)):
    return await _upd_edu(db, user_id, education_id, body)


@router.post("/me/education", status_code=201)
async def add_my_education(body: EducationIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    return await _add_edu(db, user.user_id, body)


@router.delete("/me/education/{education_id}")
async def delete_my_education(education_id: int, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    return await _del_edu(db, user.user_id, education_id)


@router.post("/{user_id}/education", status_code=201)
async def add_education(user_id: int, body: EducationIn, _: Account = HR, db: AsyncSession = Depends(get_accounts_db)):
    if await db.get(Account, user_id) is None:
        raise HTTPException(status_code=404, detail="Staff member not found")
    return await _add_edu(db, user_id, body)


@router.delete("/{user_id}/education/{education_id}")
async def delete_education(user_id: int, education_id: int, _: Account = HR, db: AsyncSession = Depends(get_accounts_db)):
    return await _del_edu(db, user_id, education_id)


def _pairs(rows) -> list[dict]:
    return [{"label": r[0] or "Not set", "value": int(r[1])} for r in rows]


@router.get("/hr/stats")
async def hr_stats(_: Account = INSIGHTS, db: AsyncSession = Depends(get_accounts_db)):
    active = "a.status = 'active'"

    async def q(sql: str, **p):
        return (await db.execute(text(sql), p)).all()

    total = (await q(f"SELECT count(*) FROM accounts a WHERE {active}"))[0][0]
    by_dept = await q(f"SELECT coalesce(d.department_name, 'No department'), count(*) FROM accounts a LEFT JOIN departments d "
                      f"USING (department_code) WHERE {active} GROUP BY 1 ORDER BY 2 DESC")
    by_gender = await q(f"SELECT a.gender, count(*) FROM accounts a WHERE {active} GROUP BY 1 ORDER BY 2 DESC")
    by_type = await q(f"SELECT a.employment_type, count(*) FROM accounts a WHERE {active} GROUP BY 1 ORDER BY 2 DESC")
    by_province = await q(f"SELECT a.work_province, count(*) FROM accounts a WHERE {active} GROUP BY 1 ORDER BY 2 DESC")
    edu = await q(
        f"SELECT e.level, count(*) FROM accounts a JOIN LATERAL (SELECT level FROM staff_education x WHERE x.user_id = a.user_id "
        f"ORDER BY array_position(:o, x.level) DESC LIMIT 1) e ON true WHERE {active} GROUP BY 1", o=LEVEL_ORDER)
    edu_rows = sorted(edu, key=lambda r: LEVEL_ORDER.index(r[0]))
    tenure = await q(
        f"SELECT CASE WHEN a.join_date IS NULL THEN 'Not set' WHEN age(a.join_date) < interval '1 year' THEN '< 1 year' "
        f"WHEN age(a.join_date) < interval '3 years' THEN '1–3 years' WHEN age(a.join_date) < interval '5 years' THEN '3–5 years' "
        f"WHEN age(a.join_date) < interval '10 years' THEN '5–10 years' ELSE '10+ years' END b, count(*) FROM accounts a "
        f"WHERE {active} GROUP BY 1")
    order = ["< 1 year", "1–3 years", "3–5 years", "5–10 years", "10+ years", "Not set"]
    ages = await q(
        f"SELECT CASE WHEN i.birthday IS NULL THEN 'Not set' WHEN date_part('year', age(i.birthday)) < 30 THEN 'Under 30' "
        f"WHEN date_part('year', age(i.birthday)) < 40 THEN '30–39' WHEN date_part('year', age(i.birthday)) < 50 THEN '40–49' "
        f"ELSE '50+' END b, count(*) FROM accounts a LEFT JOIN accounts_info i ON i.account_id = a.user_id WHERE {active} GROUP BY 1")
    age_order = ["Under 30", "30–39", "40–49", "50+", "Not set"]
    joiners = await q(
        "SELECT extract(year FROM started_at)::int y, count(DISTINCT user_id) FROM employment_timeline WHERE change_reason = 'hired' "
        "AND started_at >= date_trunc('year', now()) - interval '5 years' GROUP BY 1 ORDER BY 1")
    leavers = await q(
        "SELECT change_reason, count(*) FROM employment_timeline WHERE change_reason IN "
        "('resignation','termination','retirement','contract_end') AND started_at >= now() - interval '1 year' GROUP BY 1")
    contracts = await q(
        f"SELECT a.user_id, a.full_name, a.contract_end_date FROM accounts a WHERE {active} AND a.contract_end_date "
        f"BETWEEN current_date AND current_date + 90 ORDER BY a.contract_end_date")
    birthdays = await q(
        f"SELECT a.user_id, a.full_name, to_char(i.birthday, 'DD Mon') FROM accounts a JOIN accounts_info i ON i.account_id = a.user_id "
        f"WHERE {active} AND extract(month FROM i.birthday) = extract(month FROM now()) ORDER BY extract(day FROM i.birthday)")
    fill = (await db.execute(text(
        f"SELECT count(*) FILTER (WHERE a.profile_photo_path IS NOT NULL) photo, count(*) FILTER (WHERE a.join_date IS NOT NULL) join_date, "
        f"count(*) FILTER (WHERE a.employment_type IS NOT NULL) employment_type, count(*) FILTER (WHERE a.work_province IS NOT NULL) work_province, "
        f"count(*) FILTER (WHERE a.position_code IS NOT NULL) position, count(*) FILTER (WHERE a.reports_to_user_id IS NOT NULL) supervisor, "
        f"count(*) FILTER (WHERE i.birthday IS NOT NULL) birthday, count(*) FILTER (WHERE i.nid_number IS NOT NULL OR i.passport_number IS NOT NULL) id_document, "
        f"count(*) FILTER (WHERE i.emergency_contact_phone IS NOT NULL) emergency_contact, "
        f"count(*) FILTER (WHERE EXISTS (SELECT 1 FROM staff_education e WHERE e.user_id = a.user_id)) education "
        f"FROM accounts a LEFT JOIN accounts_info i ON i.account_id = a.user_id WHERE {active}"))).mappings().first()
    labels = {"photo": "Profile photo", "join_date": "Join date", "employment_type": "Employment type", "work_province": "Work province",
              "position": "Position", "supervisor": "Supervisor", "birthday": "Birthday", "id_document": "NID or passport",
              "emergency_contact": "Emergency contact", "education": "Education"}
    return {
        "total": total,
        "by_department": _pairs(by_dept),
        "by_gender": _pairs(by_gender),
        "by_employment_type": _pairs(by_type),
        "by_province": _pairs(by_province),
        "by_education": _pairs(edu_rows),
        "by_tenure": sorted(_pairs(tenure), key=lambda r: order.index(r["label"])),
        "by_age": sorted(_pairs(ages), key=lambda r: age_order.index(r["label"])),
        "joiners_by_year": [{"label": str(r[0]), "value": int(r[1])} for r in joiners],
        "leavers_last_year": _pairs(leavers),
        "contracts_ending": [{"user_id": r[0], "full_name": r[1], "date": r[2].isoformat()} for r in contracts],
        "birthdays_this_month": [{"user_id": r[0], "full_name": r[1], "day": r[2]} for r in birthdays],
        "completeness": [{"key": k, "label": labels[k], "filled": int(fill[k]), "total": total} for k in labels],
    }


# ---------------------------------------------------------------------------------------------------------------
# HR insights are HR-only. HR can share them with the CEO for a limited time: a normal temporary privilege grant
# (dated, with a reason, visible in Access control history and in the audit log), ended early with one click.
# ---------------------------------------------------------------------------------------------------------------
class CeoShareIn(BaseModel):
    days: int = Field(7, ge=1, le=30)
    reason: str = Field("HR insights shared with the CEO", min_length=5, max_length=300)


async def _ceos(db: AsyncSession) -> list[Account]:
    return list((await db.execute(select(Account).where(Account.position_code == CEO_POSITION, Account.status == "active")
                                  .order_by(Account.user_id))).scalars().all())


async def _shares(db: AsyncSession, user_ids: list[int]) -> list[dict]:
    if not user_ids:
        return []
    rows = (await db.execute(text(
        "SELECT up.user_privilege_id, up.user_id, a.full_name, up.starts_at, up.expires_at, up.reason, g.full_name AS granted_by "
        "FROM user_privileges up JOIN privileges p ON p.privilege_id = up.privilege_id "
        "JOIN accounts a ON a.user_id = up.user_id LEFT JOIN accounts g ON g.user_id = up.granted_by_user_id "
        "WHERE p.privilege_name = 'hr_insights' AND up.effect = 'grant' AND up.revoked_at IS NULL "
        "AND up.expires_at IS NOT NULL AND up.expires_at > now() AND up.user_id = ANY(:ids) ORDER BY up.expires_at DESC"
    ), {"ids": user_ids})).mappings().all()
    return [{**dict(r), "starts_at": r["starts_at"].isoformat(), "expires_at": r["expires_at"].isoformat()} for r in rows]


@router.get("/hr/ceo-access")
async def ceo_access(_: Account = INSIGHTS, db: AsyncSession = Depends(get_accounts_db)):
    ceos = await _ceos(db)
    return {"ceo": [{"user_id": c.user_id, "full_name": c.full_name} for c in ceos],
            "active": await _shares(db, [c.user_id for c in ceos])}


@router.post("/hr/ceo-access", status_code=201)
async def share_with_ceo(body: CeoShareIn, ip: ClientIP, hr: Account = INSIGHTS, db: AsyncSession = Depends(get_accounts_db)):
    ceos = [c for c in await _ceos(db) if c.user_id != hr.user_id]
    if not ceos:
        raise HTTPException(status_code=404, detail="No active account holds the Chief Executive Officer position")
    until = datetime.now(timezone.utc) + timedelta(days=body.days)
    granted = []
    for c in ceos:
        if await _shares(db, [c.user_id]):
            continue
        g = await access_svc.grant_privilege(db, hr, c.user_id, privilege_name="hr_insights", effect="grant", scope="all",
                                             starts_at=None, expires_at=until, reason=body.reason)
        granted.append(g.user_privilege_id)
        await write_audit(user_id=hr.user_id, action_type="hr_insights_shared", entity_type="account",
                          entity_id=str(c.user_id), after_state={"until": until.isoformat(), "reason": body.reason},
                          ip_address=ip)
    return {"granted": granted, "until": until.isoformat()}


@router.delete("/hr/ceo-access/{grant_id}")
async def end_ceo_share(grant_id: int, ip: ClientIP, hr: Account = INSIGHTS, db: AsyncSession = Depends(get_accounts_db)):
    up = await db.get(UserPrivilege, grant_id)
    ceo_ids = {c.user_id for c in await _ceos(db)}
    if up is None or up.user_id not in ceo_ids:
        raise HTTPException(status_code=404, detail="Share not found")
    await access_svc.revoke_privilege_grant(db, hr, grant_id, "HR ended the share with the CEO")
    await write_audit(user_id=hr.user_id, action_type="hr_insights_share_ended", entity_type="account",
                      entity_id=str(up.user_id), after_state={"grant_id": str(grant_id)}, ip_address=ip)
    return {"ended": grant_id}
