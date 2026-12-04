from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_client_ip, require_privilege
from app.db.apex_session import get_apex_db
from app.models import Account
from app.schemas.trade_missions import (
    AdminRegistration,
    AdminTradeMission,
    PublicTradeMissionDetail,
    PublicTradeMissionSummary,
    RegisterInterestRequest,
    RegisterInterestResponse,
    RegistrationStatusUpdate,
    TradeMissionCreate,
    TradeMissionUpdate,
)
from app.modules.trade_forms import fields_for, validate_config
from app.services import trade_missions as svc

admin_router = APIRouter(prefix="/content/trade-missions", tags=["trade-missions-admin"])
public_router = APIRouter(prefix="/public/trade-missions", tags=["trade-missions-public"])
CanManage = require_privilege("trade_mission_manage")


def _admin(m, counts: dict[int, int]) -> AdminTradeMission:
    out = AdminTradeMission.model_validate(m)
    out.registration_count = counts.get(m.mission_id, 0)
    return out


def _detail(m, *, private: bool) -> PublicTradeMissionDetail:
    out = PublicTradeMissionDetail.model_validate(m)
    out.accepts_registrations = svc.accepts_registrations(m)
    out.is_private = private
    out.form_fields = [f for f in fields_for(m) if f["enabled"]]
    form = (m.extra_metadata or {}).get("form") or {}
    out.form_mode = "google" if form.get("mode") == "google" and form.get("google_url") else "builtin"
    out.google_form_url = form.get("google_url") if out.form_mode == "google" else None
    return out


@admin_router.get("", response_model=list[AdminTradeMission])
async def admin_list(apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    counts = await svc.registration_counts(apex_db)
    return [_admin(m, counts) for m in await svc.list_admin(apex_db)]


@admin_router.post("", response_model=AdminTradeMission, status_code=201)
async def admin_create(payload: TradeMissionCreate, apex_db: AsyncSession = Depends(get_apex_db),
                       actor: Account = Depends(CanManage)):
    return _admin(await svc.create(apex_db, payload, actor_id=actor.user_id), {})


@admin_router.patch("/{mission_id}", response_model=AdminTradeMission)
async def admin_update(mission_id: int, payload: TradeMissionUpdate, apex_db: AsyncSession = Depends(get_apex_db),
                       actor: Account = Depends(CanManage)):
    m = await svc.update_mission(apex_db, mission_id, payload)
    return _admin(m, await svc.registration_counts(apex_db))


@admin_router.post("/{mission_id}/share-link", response_model=AdminTradeMission)
async def admin_rotate_link(mission_id: int, apex_db: AsyncSession = Depends(get_apex_db),
                            actor: Account = Depends(CanManage)):
    m = await svc.rotate_share_token(apex_db, mission_id)
    return _admin(m, await svc.registration_counts(apex_db))


@admin_router.delete("/{mission_id}", status_code=204)
async def admin_delete(mission_id: int, apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    await svc.delete(apex_db, mission_id)


@admin_router.get("/{mission_id}/registrations", response_model=list[AdminRegistration])
async def admin_registrations(mission_id: int, apex_db: AsyncSession = Depends(get_apex_db),
                              actor: Account = Depends(CanManage)):
    return [AdminRegistration.model_validate(r) for r in await svc.list_registrations(apex_db, mission_id)]


@admin_router.patch("/{mission_id}/registrations/{registration_id}", response_model=AdminRegistration)
async def admin_registration_status(mission_id: int, registration_id: int, payload: RegistrationStatusUpdate,
                                    apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    r = await svc.set_registration_status(apex_db, mission_id, registration_id, payload.status)
    return AdminRegistration.model_validate(r)


@public_router.get("", response_model=list[PublicTradeMissionSummary])
async def public_list(status: str | None = None, apex_db: AsyncSession = Depends(get_apex_db)):
    return [PublicTradeMissionSummary.model_validate(m) for m in await svc.list_public(apex_db, status=status)]


@public_router.get("/invite/{token}", response_model=PublicTradeMissionDetail)
async def public_invite(token: str, apex_db: AsyncSession = Depends(get_apex_db)):
    m = await svc.get_by_share_token(apex_db, token)
    return _detail(m, private=m.visibility == "link")


@public_router.post("/invite/{token}/register-interest", response_model=RegisterInterestResponse)
async def public_invite_register(token: str, payload: RegisterInterestRequest, request: Request,
                                 apex_db: AsyncSession = Depends(get_apex_db)):
    m = await svc.get_by_share_token(apex_db, token)
    result = await svc.register(apex_db, m, payload, source="private_link", ip_address=get_client_ip(request),
                                user_agent=request.headers.get("user-agent"))
    return RegisterInterestResponse(**result)


@public_router.get("/{slug}", response_model=PublicTradeMissionDetail)
async def public_detail(slug: str, apex_db: AsyncSession = Depends(get_apex_db)):
    return _detail(await svc.get_public_by_slug(apex_db, slug), private=False)


@public_router.post("/{slug}/register-interest", response_model=RegisterInterestResponse)
async def public_register(slug: str, payload: RegisterInterestRequest, request: Request,
                          apex_db: AsyncSession = Depends(get_apex_db)):
    m = await svc.get_public_by_slug(apex_db, slug)
    result = await svc.register(apex_db, m, payload, source="website", ip_address=get_client_ip(request),
                                user_agent=request.headers.get("user-agent"))
    return RegisterInterestResponse(**result)


# ---------------------------------------------------------------------------------------------------------------
# Application form per mission, exports (Excel/Google Sheets CSV, Word) and a summary for charts (GUIDE-022)
# ---------------------------------------------------------------------------------------------------------------
import csv  # noqa: E402
import html  # noqa: E402
import io  # noqa: E402
from collections import Counter  # noqa: E402

from fastapi import Response  # noqa: E402
import re  # noqa: E402
from typing import Literal  # noqa: E402

from fastapi import HTTPException  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402
from sqlalchemy.orm.attributes import flag_modified  # noqa: E402


GOOGLE_FORM = re.compile(r"^https://(docs\.google\.com/forms/|forms\.gle/)[\w\-/?=&.%]+$")


class FormIn(BaseModel):
    fields: list[dict]
    # GUIDE-024: our own form (default) or a Google Form for this mission
    mode: Literal["builtin", "google"] = "builtin"
    google_url: str | None = Field(None, max_length=500)


@admin_router.get("/{mission_id}/form")
async def get_form(mission_id: int, apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    m = await svc.get_mission(apex_db, mission_id)
    form = (m.extra_metadata or {}).get("form") or {}
    return {"fields": fields_for(m), "is_default": not form.get("fields"), "mode": form.get("mode") or "builtin",
            "google_url": form.get("google_url")}


@admin_router.put("/{mission_id}/form")
async def put_form(mission_id: int, body: FormIn, apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    m = await svc.get_mission(apex_db, mission_id)
    url = (body.google_url or "").strip() or None
    if body.mode == "google" and (not url or not GOOGLE_FORM.match(url)):
        raise HTTPException(status_code=422, detail="Paste the Google Form link (https://docs.google.com/forms/… or https://forms.gle/…)")
    if url and not GOOGLE_FORM.match(url):
        url = None
    meta = dict(m.extra_metadata or {})
    meta["form"] = {"fields": validate_config(body.fields) if body.fields else [], "mode": body.mode, "google_url": url}
    m.extra_metadata = meta
    flag_modified(m, "extra_metadata")
    await apex_db.commit()
    return {"fields": fields_for(m), "is_default": not body.fields, "mode": body.mode, "google_url": url}


def _rows(m, regs) -> tuple[list[str], list[list[str]]]:
    fields = fields_for(m)
    head = ["Date", "Status"] + [f["label"] for f in fields if f["enabled"]] + ["Source"]
    out = []
    for r in regs:
        row = [r.created_at.strftime("%Y-%m-%d %H:%M"), r.status]
        for f in fields:
            if not f["enabled"]:
                continue
            v = getattr(r, f["key"], None) if f["builtin"] else (r.answers or {}).get(f["key"])
            row.append(", ".join(v) if isinstance(v, list) else ("Yes" if v is True else "No" if v is False else (v or "")))
        out.append(row + [r.source])
    return head, out


@admin_router.get("/{mission_id}/registrations/export")
async def export_registrations(mission_id: int, format: str = "csv", apex_db: AsyncSession = Depends(get_apex_db),
                               actor: Account = Depends(CanManage)):
    m = await svc.get_mission(apex_db, mission_id)
    head, rows = _rows(m, await svc.list_registrations(apex_db, mission_id))
    name = f"{m.mission_code or m.slug}-applications"
    if format == "doc":   # Word opens this HTML document as .doc (table, landscape-friendly), no extra package
        cells = "".join(f"<th>{html.escape(h)}</th>" for h in head)
        body = "".join("<tr>" + "".join(f"<td>{html.escape(str(c))}</td>" for c in r) + "</tr>" for r in rows)
        doc = (f"<html><head><meta charset='utf-8'><title>{html.escape(m.title_en)}</title><style>"
               "@page{size:A4 landscape;margin:1.5cm}body{font-family:Calibri,Arial;font-size:10pt}"
               "table{border-collapse:collapse;width:100%}th,td{border:1px solid #999;padding:4px;vertical-align:top}"
               "th{background:#0e5128;color:#fff}</style></head><body>"
               f"<h2>{html.escape(m.title_en)}</h2><p>{len(rows)} application(s) · {html.escape(m.destination_country)}"
               f" · {m.departure_date:%d %b %Y} to {m.return_date:%d %b %Y}</p>"
               f"<table><tr>{cells}</tr>{body}</table></body></html>")
        return Response(doc.encode("utf-8"), media_type="application/msword",
                        headers={"Content-Disposition": f'attachment; filename="{name}.doc"'})
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(head)
    w.writerows(rows)
    return Response(("\ufeff" + buf.getvalue()).encode("utf-8"), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{name}.csv"'})


@admin_router.get("/{mission_id}/registrations/summary")
async def registrations_summary(mission_id: int, apex_db: AsyncSession = Depends(get_apex_db), actor: Account = Depends(CanManage)):
    m = await svc.get_mission(apex_db, mission_id)
    regs = await svc.list_registrations(apex_db, mission_id)
    fields = [f for f in fields_for(m) if f["enabled"]]
    charts = []
    for f in fields:
        if f["type"] not in ("select", "multiselect", "checkbox"):
            continue
        c: Counter = Counter()
        for r in regs:
            v = getattr(r, f["key"], None) if f["builtin"] else (r.answers or {}).get(f["key"])
            if isinstance(v, list):
                c.update(v)
            elif isinstance(v, bool):
                c["Yes" if v else "No"] += 1
            elif v:
                c[str(v)] += 1
        charts.append({"key": f["key"], "label": f["label"], "data": [{"label": k, "value": n} for k, n in c.most_common(12)]})
    by_day = Counter(r.created_at.strftime("%Y-%m-%d") for r in regs)
    return {"total": len(regs), "by_status": dict(Counter(r.status for r in regs)),
            "by_day": [{"label": d, "value": n} for d, n in sorted(by_day.items())][-30:], "charts": charts}
