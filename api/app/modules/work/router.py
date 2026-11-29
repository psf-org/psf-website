import hashlib
import json
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import and_, any_, literal, or_, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.engines import get_accounts_db
from app.models import Account
from app.models.people import ReportTemplate, WorkEntry, WorkReport
from app.modules.integrations import m365
from app.core.config import settings
from app.modules.rbac import ClientIP, CurrentUser, get_user_privileges, require_privilege
from app.modules.signatures import service as sv
from app.modules.work.periods import LABEL, custom_window, period_title, period_window

router = APIRouter(tags=["work"])
Reviewer = Depends(require_privilege("report_review"))
ORG_WIDE = {"R01", "R06", "R10"}
TEMPLATE_PRIVILEGES = {"report_review", "report_template_manage"}
ALL_PERIODS = ["weekly", "monthly", "quarterly", "yearly"]


async def template_editor(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)) -> Account:
    """Reviewers manage their department's templates; report_template_manage (M&E, admins) manages all."""
    privs = await get_user_privileges(db, user.user_id)
    if not TEMPLATE_PRIVILEGES & set(privs):
        raise HTTPException(status_code=403, detail="You do not have permission to manage report templates")
    user.org_wide_templates = "report_template_manage" in privs or user.role_code in ORG_WIDE
    return user

EntryType = Literal["task", "meeting", "concept_note", "field_visit", "training", "report", "event", "other"]
EntryStatus = Literal["planned", "in_progress", "done", "blocked"]
Period = Literal["weekly", "monthly", "quarterly", "yearly"]
TYPE_LABEL = {"task": "Task", "meeting": "Meeting", "concept_note": "Concept note", "field_visit": "Field visit",
              "training": "Training", "report": "Report", "event": "Event", "other": "Other"}


class EntryIn(BaseModel):
    entry_date: date
    entry_type: EntryType = "task"
    title: str = Field(min_length=3, max_length=200)
    details: str = Field("", max_length=4000)
    outcome: str = Field("", max_length=2000)
    status: EntryStatus = "done"
    hours: Decimal | None = Field(None, gt=0, le=24, decimal_places=2)

    @field_validator("entry_date")
    @classmethod
    def _not_far_future(cls, v: date) -> date:
        if (v - date.today()).days > 366:
            raise ValueError("Date is too far in the future")
        return v


class Section(BaseModel):
    key: str = Field(pattern=r"^[a-z0-9_]{1,30}$")
    title: str = Field(min_length=2, max_length=120)
    statuses: list[EntryStatus] = []
    types: list[EntryType] = []
    hint: str = Field("", max_length=300)


class TemplateIn(BaseModel):
    department_code: str | None = Field(None, max_length=5)
    name: str = Field(min_length=3, max_length=120)
    intro: str = Field("", max_length=1000)
    sections: list[Section] = Field(min_length=1, max_length=12)
    period_types: list[Literal["weekly", "monthly", "quarterly", "yearly"]] = Field(default_factory=lambda: list(ALL_PERIODS), min_length=1)
    is_active: bool = True

    @field_validator("sections")
    @classmethod
    def _unique(cls, v):
        if len({s.key for s in v}) != len(v):
            raise ValueError("Section keys must be unique")
        return v


class GenerateIn(BaseModel):
    period_type: Period
    anchor: date = Field(default_factory=date.today)
    # Optional own dates (e.g. a quarter following a project calendar). Both or neither.
    start: date | None = None
    end: date | None = None
    template_id: int | None = None
    replace: bool = False


class ReportEdit(BaseModel):
    title: str | None = Field(None, min_length=3, max_length=200)
    summary: str | None = Field(None, max_length=5000)
    notes: dict[str, str] | None = None


class ReviewIn(BaseModel):
    decision: Literal["approve", "return"]
    note: str = Field("", max_length=2000)
    pin: str | None = Field(None, max_length=64)


class SubmitIn(BaseModel):
    pin: str | None = Field(None, max_length=64)


class ShareIn(BaseModel):
    channel: Literal["teams", "email"]
    to: list[str] = Field(default_factory=list, max_length=20)


def _entry(e: WorkEntry) -> dict:
    return {"entry_id": e.entry_id, "entry_date": e.entry_date, "entry_type": e.entry_type, "title": e.title,
            "details": e.details, "outcome": e.outcome, "status": e.status,
            "hours": float(e.hours) if e.hours is not None else None, "updated_at": e.updated_at}


async def _own_entry(db: AsyncSession, user: Account, entry_id: int) -> WorkEntry:
    e = await db.get(WorkEntry, entry_id)
    if e is None or e.user_id != user.user_id:
        raise HTTPException(status_code=404, detail="Entry not found")
    return e


@router.get("/me/work-entries")
async def list_entries(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db),
                       date_from: date | None = None, date_to: date | None = None,
                       entry_type: EntryType | None = None, status: EntryStatus | None = None,
                       q: str | None = Query(None, max_length=100), limit: int = Query(200, ge=1, le=1000)):
    stmt = select(WorkEntry).where(WorkEntry.user_id == user.user_id)
    if date_from:
        stmt = stmt.where(WorkEntry.entry_date >= date_from)
    if date_to:
        stmt = stmt.where(WorkEntry.entry_date <= date_to)
    if entry_type:
        stmt = stmt.where(WorkEntry.entry_type == entry_type)
    if status:
        stmt = stmt.where(WorkEntry.status == status)
    if q:
        stmt = stmt.where(or_(WorkEntry.title.ilike(f"%{q}%"), WorkEntry.details.ilike(f"%{q}%")))
    rows = (await db.execute(stmt.order_by(WorkEntry.entry_date.desc(), WorkEntry.entry_id.desc()).limit(limit))).scalars().all()
    return {"items": [_entry(e) for e in rows]}


@router.post("/me/work-entries", status_code=201)
async def add_entry(body: EntryIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    e = WorkEntry(user_id=user.user_id, department_code=user.department_code, **body.model_dump())
    db.add(e)
    await db.commit()
    await db.refresh(e)
    return _entry(e)


@router.put("/me/work-entries/{entry_id}")
async def edit_entry(entry_id: int, body: EntryIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    e = await _own_entry(db, user, entry_id)
    for k, v in body.model_dump().items():
        setattr(e, k, v)
    await db.commit()
    await db.refresh(e)
    return _entry(e)


@router.delete("/me/work-entries/{entry_id}")
async def delete_entry(entry_id: int, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    await db.delete(await _own_entry(db, user, entry_id))
    await db.commit()
    return {"ok": True}


def _tpl(t: ReportTemplate) -> dict:
    return {"template_id": t.template_id, "department_code": t.department_code, "name": t.name, "intro": t.intro,
            "sections": t.sections, "period_types": list(t.period_types or ALL_PERIODS), "is_active": t.is_active,
            "updated_at": t.updated_at}


@router.get("/work/templates")
async def list_templates(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db), all_departments: bool = False):
    stmt = select(ReportTemplate)
    if not (all_departments and TEMPLATE_PRIVILEGES & set(await get_user_privileges(db, user.user_id))):
        stmt = stmt.where(ReportTemplate.is_active.is_(True),
                          or_(ReportTemplate.department_code.is_(None), ReportTemplate.department_code == user.department_code))
    rows = (await db.execute(stmt.order_by(ReportTemplate.department_code.nullsfirst(), ReportTemplate.name))).scalars().all()
    return {"items": [_tpl(t) for t in rows]}


def _check_dept(actor: Account, dept: str | None) -> None:
    if getattr(actor, "org_wide_templates", False) or actor.role_code in ORG_WIDE:
        return
    if dept is None or dept != actor.department_code:
        raise HTTPException(status_code=403, detail="You can only manage templates of your own department")


async def _save_tpl(db: AsyncSession, t: ReportTemplate, body: TemplateIn, actor: Account) -> dict:
    data = body.model_dump()
    data["sections"] = [s.model_dump() for s in body.sections]
    for k, v in data.items():
        setattr(t, k, v)
    t.updated_by_user_id = actor.user_id
    db.add(t)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="A template with this name already exists for that department")
    await db.refresh(t)
    return _tpl(t)


@router.post("/work/templates", status_code=201)
async def create_template(body: TemplateIn, actor: Account = Depends(template_editor),
                          db: AsyncSession = Depends(get_accounts_db)):
    _check_dept(actor, body.department_code)
    return await _save_tpl(db, ReportTemplate(), body, actor)


@router.put("/work/templates/{template_id}")
async def update_template(template_id: int, body: TemplateIn, actor: Account = Depends(template_editor),
                          db: AsyncSession = Depends(get_accounts_db)):
    t = await db.get(ReportTemplate, template_id)
    if t is None:
        raise HTTPException(status_code=404, detail="Template not found")
    _check_dept(actor, t.department_code)
    _check_dept(actor, body.department_code)
    return await _save_tpl(db, t, body, actor)


async def _pick_template(db: AsyncSession, user: Account, template_id: int | None, period: str) -> ReportTemplate:
    stmt = select(ReportTemplate).where(ReportTemplate.is_active.is_(True))
    if template_id:
        t = (await db.execute(stmt.where(ReportTemplate.template_id == template_id))).scalar_one_or_none()
        if t is None or t.department_code not in (None, user.department_code):
            raise HTTPException(status_code=404, detail="Template not found")
        if period not in (t.period_types or ALL_PERIODS):
            raise HTTPException(status_code=422, detail=f"The template “{t.name}” is not used for {LABEL[period].lower()} reports")
        return t
    stmt = stmt.where(literal(period) == any_(ReportTemplate.period_types))
    rows = (await db.execute(stmt.where(or_(ReportTemplate.department_code.is_(None),
                                            ReportTemplate.department_code == user.department_code))
                             .order_by(ReportTemplate.department_code.nullslast(), ReportTemplate.template_id))).scalars().all()
    if not rows:
        raise HTTPException(status_code=404, detail=f"No report template is set up for {LABEL[period].lower()} reports")
    return rows[0]


def build_sections(template_sections: list[dict], entries: list[WorkEntry]) -> list[dict]:
    used: set[int] = set()
    out = []
    for s in template_sections:
        picked = []
        for e in entries:
            if e.entry_id in used:
                continue
            if (s.get("statuses") and e.status not in s["statuses"]) or (s.get("types") and e.entry_type not in s["types"]):
                continue
            if not s.get("statuses") and not s.get("types"):
                continue
            used.add(e.entry_id)
            picked.append({"entry_id": e.entry_id, "date": e.entry_date.isoformat(), "type": TYPE_LABEL[e.entry_type],
                           "title": e.title, "details": e.details, "outcome": e.outcome, "status": e.status,
                           "hours": float(e.hours) if e.hours is not None else None})
        out.append({"key": s["key"], "title": s["title"], "hint": s.get("hint", ""), "items": picked, "note": ""})
    rest = [e for e in entries if e.entry_id not in used]
    if rest:
        out.append({"key": "other", "title": "Other activities", "hint": "", "note": "", "items": [
            {"entry_id": e.entry_id, "date": e.entry_date.isoformat(), "type": TYPE_LABEL[e.entry_type], "title": e.title,
             "details": e.details, "outcome": e.outcome, "status": e.status,
             "hours": float(e.hours) if e.hours is not None else None} for e in rest]})
    return out


def _stats(entries: list[WorkEntry]) -> dict:
    by_type: dict[str, int] = {}
    for e in entries:
        by_type[TYPE_LABEL[e.entry_type]] = by_type.get(TYPE_LABEL[e.entry_type], 0) + 1
    return {"entries": len(entries), "done": sum(e.status == "done" for e in entries),
            "hours": round(sum(float(e.hours or 0) for e in entries), 2), "by_type": by_type}


async def _report_out(db: AsyncSession, r: WorkReport) -> dict:
    names = (await db.execute(text(
        "SELECT a.full_name, coalesce(nullif(a.metadata->>'title_override',''), p.position_name) pos, d.department_name, "
        "v.full_name reviewer FROM accounts a LEFT JOIN positions p USING (position_code) LEFT JOIN departments d "
        "ON d.department_code = :dept LEFT JOIN accounts v ON v.user_id = :rev WHERE a.user_id = :u"
    ), {"u": r.user_id, "dept": r.department_code, "rev": r.reviewer_user_id})).first()
    return {"report_id": r.report_id, "user_id": r.user_id, "author": names[0], "position": names[1], "department": names[2],
            "reviewer": names[3], "template_id": r.template_id, "period_type": r.period_type, "period_label": LABEL[r.period_type],
            "period_start": r.period_start, "period_end": r.period_end, "title": r.title, "content": r.content,
            "status": r.status, "submitted_at": r.submitted_at, "reviewed_at": r.reviewed_at, "review_note": r.review_note,
            "content_sha256": r.content_sha256, "shared_to": r.shared_to, "updated_at": r.updated_at,
            "signatures": [sv.public_view(x) for x in (await db.execute(select(sv.DocumentSignature).where(
                sv.DocumentSignature.document_type == "work_report", sv.DocumentSignature.document_id == r.report_id)
                .order_by(sv.DocumentSignature.signed_at))).scalars().all()]}


@router.get("/me/reports")
async def my_reports(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    rows = (await db.execute(select(WorkReport).where(WorkReport.user_id == user.user_id)
                             .order_by(WorkReport.period_start.desc(), WorkReport.report_id.desc()).limit(200))).scalars().all()
    return {"items": [{"report_id": r.report_id, "title": r.title, "period_type": r.period_type, "period_start": r.period_start,
                       "period_end": r.period_end, "status": r.status, "updated_at": r.updated_at} for r in rows]}


@router.post("/me/reports", status_code=201)
async def generate_report(body: GenerateIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    if (body.start is None) != (body.end is None):
        raise HTTPException(status_code=422, detail="Give both a start and an end date, or neither")
    try:
        start, end = (custom_window(body.period_type, body.start, body.end) if body.start
                      else period_window(body.period_type, body.anchor))
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
    tpl = await _pick_template(db, user, body.template_id, body.period_type)
    existing = (await db.execute(select(WorkReport).where(WorkReport.user_id == user.user_id,
                                                          WorkReport.period_type == body.period_type,
                                                          WorkReport.period_start == start))).scalar_one_or_none()
    if existing and not body.replace:
        raise HTTPException(status_code=409, detail={"message": "A report for this period exists", "report_id": existing.report_id})
    if existing and existing.status in ("submitted", "approved"):
        raise HTTPException(status_code=409, detail="This report was already submitted and cannot be regenerated")
    entries = (await db.execute(select(WorkEntry).where(WorkEntry.user_id == user.user_id, WorkEntry.entry_date >= start,
                                                        WorkEntry.entry_date <= end)
                                .order_by(WorkEntry.entry_date, WorkEntry.entry_id))).scalars().all()
    old_notes = {s["key"]: s.get("note", "") for s in (existing.content.get("sections", []) if existing else [])}
    sections = build_sections(tpl.sections, list(entries))
    for s in sections:
        s["note"] = old_notes.get(s["key"], "")
    content = {"intro": tpl.intro, "template": tpl.name, "summary": existing.content.get("summary", "") if existing else "",
               "sections": sections, "stats": _stats(list(entries)), "generated_at": datetime.now(timezone.utc).isoformat()}
    r = existing or WorkReport(user_id=user.user_id, period_type=body.period_type, period_start=start)
    r.department_code, r.template_id, r.period_end = user.department_code, tpl.template_id, end
    r.title, r.content, r.status = period_title(body.period_type, start, end), content, "draft"
    r.reviewer_user_id = user.reports_to_user_id
    db.add(r)
    await db.commit()
    await db.refresh(r)
    return await _report_out(db, r)


async def _can_read(db: AsyncSession, user: Account, r: WorkReport) -> None:
    if r.user_id == user.user_id or r.reviewer_user_id == user.user_id:
        return
    if "report_review" in await get_user_privileges(db, user.user_id) and (
        user.role_code in ORG_WIDE or r.department_code == user.department_code
    ):
        return
    raise HTTPException(status_code=404, detail="Report not found")


async def _load(db: AsyncSession, report_id: int) -> WorkReport:
    r = await db.get(WorkReport, report_id)
    if r is None:
        raise HTTPException(status_code=404, detail="Report not found")
    return r


@router.get("/reports/{report_id}")
async def get_report(report_id: int, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    r = await _load(db, report_id)
    await _can_read(db, user, r)
    return await _report_out(db, r)


@router.patch("/me/reports/{report_id}")
async def edit_report(report_id: int, body: ReportEdit, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    r = await _load(db, report_id)
    if r.user_id != user.user_id:
        raise HTTPException(status_code=404, detail="Report not found")
    if r.status not in ("draft", "returned"):
        raise HTTPException(status_code=409, detail="Only drafts and returned reports can be edited")
    content = dict(r.content)
    if body.summary is not None:
        content["summary"] = body.summary
    if body.notes:
        content["sections"] = [{**s, "note": body.notes.get(s["key"], s.get("note", ""))[:3000]} for s in content["sections"]]
    if body.title:
        r.title = body.title
    r.content = content
    await db.commit()
    await db.refresh(r)
    return await _report_out(db, r)


def content_hash(r: WorkReport) -> str:
    payload = {"title": r.title, "period": [r.period_start.isoformat(), r.period_end.isoformat()], "content": r.content}
    return hashlib.sha256(json.dumps(payload, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()


async def _sign(db: AsyncSession, user: Account, r: WorkReport, purpose: str, pin: str | None, ip: str | None) -> None:
    if not pin:
        if settings.REPORT_SIGNATURE_REQUIRED:
            raise HTTPException(status_code=422, detail="Enter your signing PIN to sign this report")
        return
    title = (await db.execute(text("SELECT coalesce(nullif(a.metadata->>'title_override',''), p.position_name) FROM accounts a "
                                   "LEFT JOIN positions p USING (position_code) WHERE a.user_id = :u"), {"u": user.user_id})).scalar()
    await sv.sign(db, user_id=user.user_id, signer_name=user.full_name, signer_title=title, document_type="work_report",
                  document_id=r.report_id, document_sha256=r.content_sha256, purpose=purpose, pin=pin, ip=ip)


@router.post("/me/reports/{report_id}/submit")
async def submit_report(report_id: int, user: CurrentUser, ip: ClientIP, body: SubmitIn | None = None,
                        db: AsyncSession = Depends(get_accounts_db)):
    r = await _load(db, report_id)
    if r.user_id != user.user_id:
        raise HTTPException(status_code=404, detail="Report not found")
    if r.status not in ("draft", "returned"):
        raise HTTPException(status_code=409, detail="This report was already submitted")
    r.content_sha256 = content_hash(r)
    await _sign(db, user, r, "prepared", body.pin if body else None, ip)
    r.status, r.submitted_at = "submitted", datetime.now(timezone.utc)
    r.reviewer_user_id = r.reviewer_user_id or user.reports_to_user_id
    await db.commit()
    await db.refresh(r)
    return await _report_out(db, r)


@router.get("/work/review")
async def review_queue(actor: Account = Reviewer, db: AsyncSession = Depends(get_accounts_db),
                       status: Literal["submitted", "approved", "returned"] = "submitted"):
    stmt = select(WorkReport).where(WorkReport.status == status)
    if actor.role_code not in ORG_WIDE:
        stmt = stmt.where(or_(WorkReport.reviewer_user_id == actor.user_id,
                              and_(WorkReport.department_code == actor.department_code, WorkReport.user_id != actor.user_id)))
    rows = (await db.execute(stmt.order_by(WorkReport.submitted_at.desc()).limit(300))).scalars().all()
    return {"items": [await _report_out(db, r) for r in rows]}


@router.post("/work/review/{report_id}")
async def review_report(report_id: int, body: ReviewIn, ip: ClientIP, actor: Account = Reviewer,
                        db: AsyncSession = Depends(get_accounts_db)):
    r = await _load(db, report_id)
    await _can_read(db, actor, r)
    if r.user_id == actor.user_id:
        raise HTTPException(status_code=403, detail="You cannot review your own report")
    if r.status != "submitted":
        raise HTTPException(status_code=409, detail="Only submitted reports can be reviewed")
    if body.decision == "return" and len(body.note.strip()) < 5:
        raise HTTPException(status_code=422, detail="Say what should change when returning a report")
    if body.decision == "approve":
        await _sign(db, actor, r, "approved", body.pin, ip)
    r.status = "approved" if body.decision == "approve" else "returned"
    r.reviewer_user_id, r.reviewed_at, r.review_note = actor.user_id, datetime.now(timezone.utc), body.note.strip() or None
    await db.commit()
    await db.refresh(r)
    return await _report_out(db, r)


@router.get("/integrations/m365/status")
async def m365_status(_: CurrentUser):
    return m365.status()


@router.post("/me/reports/{report_id}/share")
async def share_report(report_id: int, body: ShareIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    r = await _load(db, report_id)
    if r.user_id != user.user_id:
        raise HTTPException(status_code=404, detail="Report not found")
    if r.status == "draft":
        raise HTTPException(status_code=409, detail="Submit the report before sharing it")
    report = await _report_out(db, r)
    target = await m365.share_report(report, channel=body.channel, to=body.to, sender_email=str(user.email))
    r.shared_to = ((r.shared_to + "\n") if r.shared_to else "") + f"{datetime.now(timezone.utc):%Y-%m-%d %H:%M} {target}"
    await db.commit()
    return {"ok": True, "shared_to": target}
