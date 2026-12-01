import re
import secrets
from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from pydantic import BaseModel, Field, HttpUrl, field_validator
from sqlalchemy import func, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.engines import get_accounts_db
from app.models import Account
from app.models.people import BusinessCard, CardTemplate, EmploymentCard
from app.modules.rbac import CurrentUser, require_privilege

admin = APIRouter(prefix="/hr/cards", tags=["employment-cards"])
me = APIRouter(prefix="/me/business-card", tags=["business-card"])
me_card = APIRouter(prefix="/me/employment-card", tags=["employment-cards"])
public = APIRouter(prefix="/public", tags=["public-cards"])
Manage = Depends(require_privilege("card_manage"))

HEX = r"^#[0-9a-fA-F]{6}$"
RESERVED = {"admin", "api", "new", "edit", "me", "psf", "staff", "board", "ceo", "card", "cards"}
_PERSON = (
    "SELECT a.user_id, a.full_name, a.firstname, a.lastname, a.username, a.email, a.telephone, a.staff_code, a.status, "
    "a.profile_photo_path AS photo, a.gender, coalesce(nullif(a.metadata->>'title_override', ''), p.position_name) AS position, "
    "d.department_name AS department, i.blood_type, i.emergency_contact_name, i.emergency_contact_phone, "
    "coalesce(p.hierarchy_level, 9) AS level, a.position_code "
    "FROM accounts a LEFT JOIN positions p USING (position_code) LEFT JOIN departments d USING (department_code) "
    "LEFT JOIN accounts_info i ON i.account_id = a.user_id"
)


class Layout(BaseModel):
    accent: str = Field("#1a7a3f", pattern=HEX)
    band: str = Field("#0e5128", pattern=HEX)
    highlight: str = Field("#ee7f24", pattern=HEX)
    photo_shape: str = Field("rounded", pattern="^(rounded|circle|square)$")
    photo_size: int = Field(46, ge=30, le=60)
    show_department: bool = True
    show_staff_code: bool = True
    show_qr: bool = True
    show_blood_type: bool = False
    show_emergency: bool = True
    back_note: str = Field("", max_length=300)
    back_title: str = Field("Employee identification", max_length=40)
    signature_path: str | None = Field(None, pattern=r"^/uploads/cards/signatures/[0-9a-f]{16}\.png$")
    signatory_name: str = Field("", max_length=80)
    signatory_title: str = Field("Chief Executive Officer", max_length=80)
    validity_years: int = Field(3, ge=1, le=5)


class TemplateIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    layout: Layout
    is_default: bool = False


class IssueIn(BaseModel):
    user_ids: list[int] = Field(min_length=1, max_length=200)
    template_id: int | None = None


class RevokeIn(BaseModel):
    status: str = Field(pattern="^(revoked|lost)$")
    notes: str = Field(min_length=3, max_length=500)


def _tpl(t: CardTemplate) -> dict:
    return {"template_id": t.template_id, "name": t.name, "layout": t.layout, "is_default": t.is_default,
            "updated_at": t.updated_at}


def _site(path: str) -> str:
    return f"{settings.PUBLIC_SITE_URL.rstrip('/')}{path}"


@admin.get("/templates")
async def list_templates(_: Account = Manage, db: AsyncSession = Depends(get_accounts_db)):
    rows = (await db.execute(select(CardTemplate).order_by(CardTemplate.is_default.desc(), CardTemplate.name))).scalars().all()
    return {"items": [_tpl(t) for t in rows]}


async def _save_template(db: AsyncSession, t: CardTemplate, body: TemplateIn) -> dict:
    if body.is_default:
        await db.execute(update(CardTemplate).where(CardTemplate.template_id != (t.template_id or 0)).values(is_default=False))
    t.name, t.layout, t.is_default = body.name, body.layout.model_dump(), body.is_default
    t.updated_at = datetime.now(timezone.utc)
    db.add(t)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="A template with this name already exists")
    await db.refresh(t)
    return _tpl(t)


@admin.post("/templates", status_code=201)
async def create_template(body: TemplateIn, actor: Account = Manage, db: AsyncSession = Depends(get_accounts_db)):
    return await _save_template(db, CardTemplate(created_by_user_id=actor.user_id), body)


@admin.put("/templates/{template_id}")
async def update_template(template_id: int, body: TemplateIn, _: Account = Manage, db: AsyncSession = Depends(get_accounts_db)):
    t = await db.get(CardTemplate, template_id)
    if t is None:
        raise HTTPException(status_code=404, detail="Template not found")
    return await _save_template(db, t, body)


@admin.post("/templates/signature", status_code=201)
async def upload_signature(file: UploadFile = File(...), _: Account = Manage):
    """Picture of the authorised signature (e.g. the CEO's, signed on white paper or a transparent PNG).
    Put the returned path in the design's signature_path and save the design."""
    from app.common.media import MediaError, save_signature
    try:
        return {"signature_path": save_signature(await file.read())}
    except MediaError as e:
        raise HTTPException(status_code=422, detail=str(e)) from None


@admin.get("")
async def list_cards(q: str | None = Query(None, max_length=100), _: Account = Manage, db: AsyncSession = Depends(get_accounts_db)):
    sql = (
        f"SELECT x.user_id, x.full_name, x.staff_code, x.position, x.department, x.photo, c.card_id, c.card_number, c.issued_on, "
        f"c.expires_on, c.status AS card_status FROM ({_PERSON} WHERE a.status = 'active') x "
        f"LEFT JOIN employment_cards c ON c.user_id = x.user_id AND c.status = 'active'"
    )
    params = {}
    if q:
        sql += " WHERE x.full_name ILIKE :q OR x.staff_code ILIKE :q"
        params["q"] = f"%{q.strip()}%"
    rows = (await db.execute(text(sql + " ORDER BY x.full_name"), params)).mappings().all()
    today = date.today()
    return {"items": [{**dict(r), "expired": bool(r["expires_on"] and r["expires_on"] < today)} for r in rows]}


async def _template(db: AsyncSession, template_id: int | None) -> CardTemplate:
    q = select(CardTemplate).where(CardTemplate.template_id == template_id) if template_id else \
        select(CardTemplate).where(CardTemplate.is_default.is_(True))
    t = (await db.execute(q)).scalar_one_or_none()
    if t is None:
        raise HTTPException(status_code=404, detail="Card template not found")
    return t


def _add_years(d: date, years: int) -> date:
    try:
        return d.replace(year=d.year + years)
    except ValueError:
        return d.replace(year=d.year + years, day=28)


@admin.post("/issue", status_code=201)
async def issue_cards(body: IssueIn, actor: Account = Manage, db: AsyncSession = Depends(get_accounts_db)):
    t = await _template(db, body.template_id)
    years = int(t.layout.get("validity_years", 3))
    issued = []
    for uid in dict.fromkeys(body.user_ids):
        acc = await db.get(Account, uid)
        if acc is None or acc.status != "active":
            raise HTTPException(status_code=422, detail=f"Staff {uid} is not an active account")
        await db.execute(update(EmploymentCard).where(EmploymentCard.user_id == uid, EmploymentCard.status == "active")
                         .values(status="replaced", revoked_at=datetime.now(timezone.utc)))
        n = (await db.execute(select(func.count()).where(EmploymentCard.user_id == uid))).scalar_one() + 1
        today = date.today()
        card = EmploymentCard(user_id=uid, card_number=f"{acc.staff_code}-{n:02d}", template_id=t.template_id,
                              issued_on=today, expires_on=_add_years(today, years), status="active",
                              verify_token=secrets.token_urlsafe(18), issued_by_user_id=actor.user_id)
        db.add(card)
        await db.flush()
        issued.append(card.card_id)
    await db.commit()
    return {"card_ids": issued}


@admin.post("/{card_id}/revoke")
async def revoke_card(card_id: int, body: RevokeIn, _: Account = Manage, db: AsyncSession = Depends(get_accounts_db)):
    c = await db.get(EmploymentCard, card_id)
    if c is None or c.status != "active":
        raise HTTPException(status_code=404, detail="Active card not found")
    c.status, c.notes, c.revoked_at = body.status, body.notes, datetime.now(timezone.utc)
    await db.commit()
    return {"ok": True}


@admin.get("/print")
async def print_sheet(ids: str = Query(..., pattern=r"^\d+(,\d+){0,199}$"), _: Account = Manage,
                      db: AsyncSession = Depends(get_accounts_db)):
    card_ids = [int(x) for x in ids.split(",")]
    rows = (await db.execute(text(
        f"SELECT c.card_id, c.card_number, c.issued_on, c.expires_on, c.status, c.verify_token, t.layout, x.* "
        f"FROM employment_cards c JOIN ({_PERSON}) x ON x.user_id = c.user_id "
        f"LEFT JOIN card_templates t ON t.template_id = c.template_id WHERE c.card_id = ANY(:ids) ORDER BY x.full_name"
    ), {"ids": card_ids})).mappings().all()
    items = []
    for r in rows:
        d = dict(r)
        d["verify_url"] = _site(f"/verify/{d.pop('verify_token')}")
        d["layout"] = Layout(**(d["layout"] or {})).model_dump()
        for k in ("email", "telephone", "username", "status", "gender"):
            d.pop(k, None)
        items.append(d)
    return {"items": items}


@me_card.get("")
async def my_employment_card(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    """The signed-in employee's own active card, to show on the phone (front, back, QR that anyone can verify).
    None until HR issues one in Dashboard > People > Employment cards."""
    r = (await db.execute(text(
        f"SELECT c.card_id, c.card_number, c.issued_on, c.expires_on, c.status, c.verify_token, t.layout, x.* "
        f"FROM employment_cards c JOIN ({_PERSON}) x ON x.user_id = c.user_id "
        f"LEFT JOIN card_templates t ON t.template_id = c.template_id "
        f"WHERE c.user_id = :u AND c.status = 'active' ORDER BY c.issued_on DESC, c.card_id DESC LIMIT 1"
    ), {"u": user.user_id})).mappings().first()
    if r is None:
        return {"card": None}
    d = dict(r)
    d["verify_url"] = _site(f"/verify/{d.pop('verify_token')}")
    d["layout"] = Layout(**(d["layout"] or {})).model_dump()
    d["expired"] = bool(d["expires_on"] and d["expires_on"] < date.today())
    for k in ("email", "telephone", "username", "status", "gender"):
        d.pop(k, None)
    return {"card": d}


@public.get("/verify/{token}")
async def verify_card(token: str, db: AsyncSession = Depends(get_accounts_db)):
    if not re.fullmatch(r"[A-Za-z0-9_-]{16,40}", token):
        raise HTTPException(status_code=404, detail="Card not found")
    r = (await db.execute(text(
        f"SELECT c.card_number, c.status, c.expires_on, x.full_name, x.position, x.department, x.photo, x.status AS account_status "
        f"FROM employment_cards c JOIN ({_PERSON}) x ON x.user_id = c.user_id WHERE c.verify_token = :t"
    ), {"t": token})).mappings().first()
    if r is None:
        raise HTTPException(status_code=404, detail="Card not found")
    valid = r["status"] == "active" and r["account_status"] == "active" and r["expires_on"] >= date.today()
    reason = None if valid else ("expired" if r["expires_on"] < date.today() else r["status"] if r["status"] != "active" else "inactive")
    out = {"valid": valid, "reason": reason, "card_number": r["card_number"], "expires_on": r["expires_on"]}
    if valid:
        out |= {"full_name": r["full_name"], "position": r["position"], "department": r["department"], "photo": r["photo"]}
    return out


class BusinessCardIn(BaseModel):
    slug: str = Field(min_length=3, max_length=80, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")
    headline: str | None = Field(None, max_length=150)
    about: str = Field("", max_length=600)
    phone: str | None = Field(None, pattern=r"^\+?[0-9]{9,15}$")
    email: str | None = Field(None, max_length=200, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    show_phone: bool = True
    show_email: bool = True
    whatsapp: str | None = Field(None, pattern=r"^\+?[0-9]{9,15}$")
    linkedin_url: HttpUrl | None = None
    x_handle: str | None = Field(None, pattern=r"^@?[A-Za-z0-9_]{1,15}$")
    website_url: HttpUrl | None = None
    theme: str = Field("green", pattern="^(green|deep|orange|light)$")
    is_published: bool = False

    @field_validator("slug")
    @classmethod
    def _slug(cls, v: str) -> str:
        if v in RESERVED:
            raise ValueError("This address is reserved; choose another")
        return v

    @field_validator("linkedin_url")
    @classmethod
    def _linkedin(cls, v):
        if v and not (v.host or "").endswith("linkedin.com"):
            raise ValueError("Use a linkedin.com address")
        return v


def _slugify(*parts: str) -> str:
    s = "-".join(p for p in parts if p).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s.encode("ascii", "ignore").decode()).strip("-")
    return s[:80] or "staff"


async def _person(db: AsyncSession, user_id: int) -> dict:
    r = (await db.execute(text(f"{_PERSON} WHERE a.user_id = :u"), {"u": user_id})).mappings().first()
    return dict(r)


def _card_out(card: BusinessCard | None, person: dict) -> dict:
    base = {"full_name": person["full_name"], "position": person["position"], "department": person["department"],
            "photo": person["photo"], "staff_code": person["staff_code"]}
    if card is None:
        return {**base, "exists": False, "slug": _slugify(person["firstname"], person["lastname"]), "headline": person["position"],
                "about": "", "phone": person["telephone"], "email": person["email"], "show_phone": True, "show_email": True,
                "whatsapp": None, "linkedin_url": None, "x_handle": None, "website_url": None, "theme": "green",
                "is_published": False, "view_count": 0, "public_url": None}
    out = {k: getattr(card, k) for k in ("slug", "headline", "about", "phone", "email", "show_phone", "show_email", "whatsapp",
                                          "linkedin_url", "x_handle", "website_url", "theme", "is_published", "view_count")}
    return {**base, **out, "exists": True, "public_url": _site(f"/staff/{card.slug}") if card.is_published else None}


@me.get("")
async def my_card(user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    return _card_out(await db.get(BusinessCard, user.user_id), await _person(db, user.user_id))


@me.put("")
async def save_my_card(body: BusinessCardIn, user: CurrentUser, db: AsyncSession = Depends(get_accounts_db)):
    card = await db.get(BusinessCard, user.user_id) or BusinessCard(user_id=user.user_id)
    data = body.model_dump()
    for k in ("linkedin_url", "website_url"):
        data[k] = str(data[k]) if data[k] else None
    if data["x_handle"]:
        data["x_handle"] = data["x_handle"].lstrip("@")
    if data["is_published"] and not card.is_published:
        card.published_at = datetime.now(timezone.utc)
    for k, v in data.items():
        setattr(card, k, v)
    card.updated_at = datetime.now(timezone.utc)
    db.add(card)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=409, detail="This address is already taken; choose another")
    await db.refresh(card)
    return _card_out(card, await _person(db, user.user_id))


@public.get("/staff-cards/{slug}")
async def public_card(slug: str, db: AsyncSession = Depends(get_accounts_db)):
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug) or len(slug) > 80:
        raise HTTPException(status_code=404, detail="Card not found")
    card = (await db.execute(select(BusinessCard).where(BusinessCard.slug == slug, BusinessCard.is_published.is_(True)))).scalar_one_or_none()
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found")
    person = await _person(db, card.user_id)
    if person["status"] != "active":
        raise HTTPException(status_code=404, detail="Card not found")
    await db.execute(update(BusinessCard).where(BusinessCard.user_id == card.user_id).values(view_count=BusinessCard.view_count + 1))
    await db.commit()
    out = _card_out(card, person)
    if not card.show_phone:
        out["phone"] = None
    if not card.show_email:
        out["email"] = None
    for k in ("show_phone", "show_email", "is_published", "view_count", "exists", "staff_code"):
        out.pop(k, None)
    return out
