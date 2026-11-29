import secrets
from datetime import date, datetime, timedelta, timezone

import httpx
import pytest
from sqlalchemy import text

from app.db.engines import AccountsSession, ApexSession
from app.modules.integrations import m365
from app.modules.work.periods import period_window
from tests.conftest import login

def H(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def soon(days: int = 7) -> str:
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


@pytest.fixture(scope="module")
async def tokens(client, users):
    async with AccountsSession() as s:
        for t in ("access_changes", "user_role_grants", "user_privileges", "employment_cards", "business_cards",
                  "work_reports", "work_entries", "staff_education"):
            await s.execute(text(f"DELETE FROM {t} WHERE user_id IN (SELECT user_id FROM accounts WHERE username LIKE 'pytest.%')"))
        await s.execute(text("DELETE FROM role_menus WHERE role_code = 'R09'"))
        await s.execute(text("UPDATE accounts SET reports_to_user_id = NULL WHERE username LIKE 'pytest.%'"))
        await s.commit()
    return {"admin": await login(client, "admin"), "staff": await login(client, "staff")}


async def menu_keys(client, token) -> set[str]:
    r = await client.get("/api/v1/me/menu", headers=H(token))
    assert r.status_code == 200
    return {i["key"] for g in r.json()["groups"] for i in g["items"]}


async def privs(client, token) -> set[str]:
    return set((await client.get("/api/v1/auth/me", headers=H(token))).json()["privileges"])


async def test_menu_follows_privileges(client, tokens):
    staff, admin = await menu_keys(client, tokens["staff"]), await menu_keys(client, tokens["admin"])
    assert {"me.overview", "me.card", "work.log", "work.reports"} <= staff
    assert not staff & {"system.access", "system.health", "people.staff", "work.review"}
    assert {"system.access", "system.health", "people.cards", "content.stories", "system.console"} <= admin
    r = await client.get("/api/v1/admin/access/users/1", headers=H(tokens["staff"]))
    assert r.status_code == 403


async def test_temporary_role_lifecycle(client, users, tokens):
    sid, a = users["staff"], H(tokens["admin"])
    bad = await client.post(f"/api/v1/admin/access/users/{sid}/role-grants", headers=a,
                            json={"role_code": "R03", "expires_at": "2001-01-01T00:00:00Z", "reason": "Covering comms"})
    assert bad.status_code == 422
    too_long = await client.post(f"/api/v1/admin/access/users/{sid}/role-grants", headers=a,
                                 json={"role_code": "R03", "expires_at": soon(400), "reason": "Covering comms"})
    assert too_long.status_code == 422
    r = await client.post(f"/api/v1/admin/access/users/{sid}/role-grants", headers=a,
                          json={"role_code": "R03", "expires_at": soon(), "reason": "Covering comms during leave"})
    assert r.status_code == 201, r.text
    gid = r.json()["grant_id"]
    assert "announcement_manage" in await privs(client, tokens["staff"])
    assert "content.announcements" in await menu_keys(client, tokens["staff"])
    summary = (await client.get(f"/api/v1/admin/access/users/{sid}", headers=a)).json()
    assert summary["role_grants"][0]["state"] == "active" and "announcement_manage" in summary["extra"]
    assert "temporary_role:R03" in summary["sources"]["announcement_manage"]
    assert (await client.post(f"/api/v1/admin/access/role-grants/{gid}/revoke", headers=a, json={"reason": "Leave ended"})).status_code == 200
    assert "announcement_manage" not in await privs(client, tokens["staff"])
    async with AccountsSession() as s:
        await s.execute(text("INSERT INTO user_role_grants (user_id, role_code, starts_at, expires_at, reason) VALUES "
                             "(:u, 'R03', now() - interval '3 days', now() - interval '1 day', 'Old cover')"), {"u": sid})
        await s.commit()
    assert "announcement_manage" not in await privs(client, tokens["staff"])
    states = {g["state"] for g in (await client.get(f"/api/v1/admin/access/users/{sid}", headers=a)).json()["role_grants"]}
    assert states == {"revoked", "expired"}
    hist = (await client.get(f"/api/v1/admin/access/history?user_id={sid}", headers=a)).json()["items"]
    assert [h["action"] for h in hist[:2]] == ["role_grant_revoked", "role_granted"]
    assert hist[0]["actor_name"] and hist[0]["reason"] == "Leave ended"


async def test_privilege_grant_deny_and_escalation(client, users, tokens):
    sid, aid, a = users["staff"], users["admin"], H(tokens["admin"])
    me = await client.post(f"/api/v1/admin/access/users/{aid}/privilege-grants", headers=a,
                           json={"privilege_name": "sms_send", "reason": "Self service try"})
    assert me.status_code == 403
    r = await client.post(f"/api/v1/admin/access/users/{sid}/privilege-grants", headers=a,
                          json={"privilege_name": "access_manage", "expires_at": soon(2), "reason": "Help with onboarding"})
    assert r.status_code == 201
    s = H(tokens["staff"])
    esc = await client.post(f"/api/v1/admin/access/users/{aid}/privilege-grants", headers=s,
                            json={"privilege_name": "role_manage", "reason": "I want more"})
    assert esc.status_code == 403
    other = (await client.post(f"/api/v1/admin/access/users/{users['inactive']}/privilege-grants", headers=s,
                               json={"privilege_name": "role_manage", "reason": "Not mine to give"}))
    assert other.status_code == 403 and "hold yourself" in other.json()["detail"]
    deny = await client.post(f"/api/v1/admin/access/users/{sid}/privilege-grants", headers=a,
                             json={"privilege_name": "post_create", "effect": "revoke", "reason": "Paused publishing"})
    assert deny.status_code == 201
    assert "post_create" not in await privs(client, tokens["staff"])
    await client.post(f"/api/v1/admin/access/privilege-grants/{deny.json()['grant_id']}/revoke", headers=a, json={"reason": "Resumed"})
    await client.post(f"/api/v1/admin/access/privilege-grants/{r.json()['grant_id']}/revoke", headers=a, json={"reason": "Done now"})
    assert "access_manage" not in await privs(client, tokens["staff"])


async def test_role_menu_hide_and_show(client, tokens):
    a = H(tokens["admin"])
    m = (await client.get("/api/v1/admin/access/roles/R09/menus", headers=a)).json()["items"]
    assert next(i for i in m if i["key"] == "me.card")["visible"] is True
    r = await client.put("/api/v1/admin/access/roles/R09/menus", headers=a,
                         json={"menu_key": "me.card", "visible": False, "reason": "Cards not launched yet"})
    assert r.status_code == 200
    assert "me.card" not in await menu_keys(client, tokens["staff"])
    await client.put("/api/v1/admin/access/roles/R09/menus", headers=a, json={"menu_key": "me.card", "visible": True, "reason": "Launched now"})
    assert "me.card" in await menu_keys(client, tokens["staff"])
    bad = await client.put("/api/v1/admin/access/roles/R09/menus", headers=a,
                           json={"menu_key": "system.console", "visible": True, "reason": "Should fail"})
    assert bad.status_code == 422


async def test_hr_record_education_and_stats(client, users, tokens):
    sid, aid, a = users["staff"], users["admin"], H(tokens["admin"])
    body = {"employment_type": "permanent", "work_province": "Kigali", "work_location": "HQ Gikondo", "reports_to_user_id": aid}
    r = await client.put(f"/api/v1/people/{sid}/hr", headers=a, json=body)
    assert r.status_code == 200 and r.json()["reports_to_name"]
    loop = await client.put(f"/api/v1/people/{aid}/hr", headers=a, json={"reports_to_user_id": sid})
    assert loop.status_code == 422 and "loop" in loop.json()["detail"]
    assert (await client.put(f"/api/v1/people/{sid}/hr", headers=H(tokens["staff"]), json=body)).status_code == 403
    e = await client.post("/api/v1/people/me/education", headers=H(tokens["staff"]),
                          json={"level": "masters", "field_of_study": "Economics", "institution": "University of Rwanda", "end_year": 2019})
    assert e.status_code == 201
    mine = (await client.get(f"/api/v1/people/{sid}/hr", headers=H(tokens["staff"]))).json()
    assert mine["staff_code"].startswith("PSF-") and mine["education"][0]["level"] == "masters"
    assert (await client.get(f"/api/v1/people/{aid}/hr", headers=H(tokens["staff"]))).status_code == 403
    st = (await client.get("/api/v1/people/hr/stats", headers=a)).json()
    assert st["total"] >= 2 and any(x["label"] == "masters" for x in st["by_education"])
    assert {c["key"] for c in st["completeness"]} >= {"birthday", "education", "supervisor"}


async def test_employment_card_issue_print_verify(client, users, tokens):
    a = H(tokens["admin"])
    tpls = (await client.get("/api/v1/hr/cards/templates", headers=a)).json()["items"]
    assert tpls and tpls[0]["is_default"]
    bad = await client.post("/api/v1/hr/cards/templates", headers=a, json={"name": "Bad", "layout": {"accent": "green"}})
    assert bad.status_code == 422
    r = await client.post("/api/v1/hr/cards/issue", headers=a, json={"user_ids": [users["staff"]]})
    assert r.status_code == 201
    cid = r.json()["card_ids"][0]
    item = (await client.get(f"/api/v1/hr/cards/print?ids={cid}", headers=a)).json()["items"][0]
    assert item["card_number"].startswith(item["staff_code"]) and "/verify/" in item["verify_url"]
    assert "email" not in item and item["layout"]["validity_years"] == 3
    token = item["verify_url"].rsplit("/", 1)[1]
    v = (await client.get(f"/api/v1/public/verify/{token}")).json()
    assert v["valid"] and v["full_name"] == "Py Staff"
    again = await client.post("/api/v1/hr/cards/issue", headers=a, json={"user_ids": [users["staff"]]})
    old = (await client.get(f"/api/v1/public/verify/{token}")).json()
    assert old["valid"] is False and old["reason"] == "replaced" and "full_name" not in old
    await client.post(f"/api/v1/hr/cards/{again.json()['card_ids'][0]}/revoke", headers=a, json={"status": "lost", "notes": "Reported lost"})
    assert (await client.get("/api/v1/public/verify/not-a-real-token-xx")).status_code == 404
    assert (await client.post("/api/v1/hr/cards/issue", headers=H(tokens["staff"]), json={"user_ids": [1]})).status_code == 403


async def test_business_card_self_service_and_public(client, users, tokens):
    s = H(tokens["staff"])
    draft = (await client.get("/api/v1/me/business-card", headers=s)).json()
    assert draft["exists"] is False and draft["slug"] == "py-staff"
    assert (await client.put("/api/v1/me/business-card", headers=s, json={"slug": "admin"})).status_code == 422
    assert (await client.put("/api/v1/me/business-card", headers=s,
                             json={"slug": "py-staff", "linkedin_url": "https://evil.example.com/x"})).status_code == 422
    body = {"slug": "py-staff", "headline": "Membership Officer", "email": "py@psf.org.rw", "phone": "+250788000000",
            "show_email": False, "linkedin_url": "https://www.linkedin.com/in/py-staff", "x_handle": "@pystaff",
            "theme": "deep", "is_published": False}
    saved = (await client.put("/api/v1/me/business-card", headers=s, json=body)).json()
    assert saved["public_url"] is None
    assert (await client.get("/api/v1/public/staff-cards/py-staff")).status_code == 404
    saved = (await client.put("/api/v1/me/business-card", headers=s, json={**body, "is_published": True})).json()
    assert saved["public_url"].endswith("/staff/py-staff") and saved["x_handle"] == "pystaff"
    pub = (await client.get("/api/v1/public/staff-cards/py-staff")).json()
    assert pub["email"] is None and pub["phone"] == "+250788000000" and pub["theme"] == "deep" and "staff_code" not in pub
    clash = await client.put("/api/v1/me/business-card", headers=H(tokens["admin"]), json={"slug": "py-staff"})
    assert clash.status_code == 409


def test_period_windows():
    d = date(2026, 11, 12)
    assert period_window("weekly", d) == (date(2026, 11, 9), date(2026, 11, 15))
    assert period_window("monthly", d) == (date(2026, 11, 1), date(2026, 11, 30))
    assert period_window("quarterly", d) == (date(2026, 10, 1), date(2026, 12, 31))
    assert period_window("yearly", d) == (date(2026, 1, 1), date(2026, 12, 31))
    assert period_window("monthly", date(2028, 2, 10)) == (date(2028, 2, 1), date(2028, 2, 29))


async def test_work_log_report_review_and_share(client, users, tokens, monkeypatch):
    s, a = H(tokens["staff"]), H(tokens["admin"])
    d = date(2026, 10, 15)
    for title, kind, status in [("Drafted SME concept note", "concept_note", "done"), ("Met RDB on export permits", "meeting", "done"),
                                ("Exhibitor list for EAC fair", "task", "in_progress"), ("Venue contract", "task", "blocked"),
                                ("Plan Q1 trainings", "training", "planned")]:
        r = await client.post("/api/v1/me/work-entries", headers=s, json={"entry_date": str(d), "entry_type": kind, "title": title,
                                                                           "status": status, "hours": 2})
        assert r.status_code == 201
    assert (await client.post("/api/v1/me/work-entries", headers=s, json={"entry_date": "2026-10-15", "title": "x"})).status_code == 422
    listed = (await client.get("/api/v1/me/work-entries?date_from=2026-10-01&date_to=2026-10-31", headers=s)).json()["items"]
    assert len(listed) == 5
    rep = await client.post("/api/v1/me/reports", headers=s, json={"period_type": "monthly", "anchor": "2026-10-20"})
    assert rep.status_code == 201, rep.text
    rep = rep.json()
    titles = {sec["key"]: [i["title"] for i in sec["items"]] for sec in rep["content"]["sections"]}
    assert titles["done"] == ["Drafted SME concept note", "Met RDB on export permits"]
    assert titles["blocked"] == ["Venue contract"] and titles["next"] == ["Plan Q1 trainings"]
    assert rep["title"] == "Monthly report, October 2026" and rep["content"]["stats"]["hours"] == 10
    assert rep["reviewer"] == "Py Admin"
    dup = await client.post("/api/v1/me/reports", headers=s, json={"period_type": "monthly", "anchor": "2026-10-02"})
    assert dup.status_code == 409 and dup.json()["detail"]["report_id"] == rep["report_id"]
    rid = rep["report_id"]
    ed = await client.patch(f"/api/v1/me/reports/{rid}", headers=s, json={"summary": "Busy month.", "notes": {"blocked": "Waiting on legal."}})
    assert ed.json()["content"]["summary"] == "Busy month."
    regen = (await client.post("/api/v1/me/reports", headers=s, json={"period_type": "monthly", "anchor": "2026-10-02", "replace": True})).json()
    assert regen["content"]["summary"] == "Busy month." and next(x for x in regen["content"]["sections"] if x["key"] == "blocked")["note"]
    assert (await client.post(f"/api/v1/me/reports/{rid}/share", headers=s, json={"channel": "teams"})).status_code == 409
    sub = (await client.post(f"/api/v1/me/reports/{rid}/submit", headers=s)).json()
    assert sub["status"] == "submitted" and len(sub["content_sha256"]) == 64
    assert (await client.patch(f"/api/v1/me/reports/{rid}", headers=s, json={"summary": "late"})).status_code == 409
    assert (await client.post(f"/api/v1/work/review/{rid}", headers=s, json={"decision": "approve"})).status_code == 403
    queue = (await client.get("/api/v1/work/review", headers=a)).json()["items"]
    assert rid in [q["report_id"] for q in queue]
    ret = await client.post(f"/api/v1/work/review/{rid}", headers=a, json={"decision": "return", "note": ""})
    assert ret.status_code == 422
    ok = (await client.post(f"/api/v1/work/review/{rid}", headers=a, json={"decision": "approve", "note": "Good work"})).json()
    assert ok["status"] == "approved"
    assert (await client.post(f"/api/v1/me/reports/{rid}/share", headers=s, json={"channel": "teams"})).status_code == 409

    seen = []

    def handler(req: httpx.Request):
        seen.append(req)
        return httpx.Response(202)

    monkeypatch.setattr(m365.settings, "M365_TEAMS_WEBHOOK_URL", "https://psf.webhook.office.com/workflows/x")
    monkeypatch.setattr(m365, "_transport", httpx.MockTransport(handler))
    shared = await client.post(f"/api/v1/me/reports/{rid}/share", headers=s, json={"channel": "teams"})
    assert shared.status_code == 200 and seen and b"AdaptiveCard" in seen[0].content
    assert "teams" in (await client.get(f"/api/v1/reports/{rid}", headers=s)).json()["shared_to"]


async def test_m365_mail_uses_graph(monkeypatch):
    calls = []

    def handler(req: httpx.Request):
        calls.append(str(req.url))
        if "oauth2" in str(req.url):
            return httpx.Response(200, json={"access_token": "tok"})
        assert req.headers["authorization"] == "Bearer tok"
        return httpx.Response(202)

    monkeypatch.setattr(m365.settings, "M365_TENANT_ID", "tenant")
    monkeypatch.setattr(m365.settings, "M365_CLIENT_ID", "client")
    from pydantic import SecretStr
    monkeypatch.setattr(m365.settings, "M365_CLIENT_SECRET", SecretStr("secret"))
    monkeypatch.setattr(m365, "_transport", httpx.MockTransport(handler))
    r = {"title": "Monthly report", "author": "A", "position": "P", "department": "D", "period_start": "2026-10-01",
         "period_end": "2026-10-31", "content": {"sections": [{"title": "Done", "items": [{"date": "2026-10-02", "title": "<b>x</b>"}]}]},
         "content_sha256": "ab"}
    out = await m365.share_report(r, channel="email", to=["dg@psf.org.rw"], sender_email="me@psf.org.rw")
    assert out == "email:dg@psf.org.rw" and calls[1].endswith("/users/me@psf.org.rw/sendMail")
    assert "&lt;b&gt;" in m365.report_html(r)


async def test_system_page(client, tokens):
    a = H(tokens["admin"])
    h = (await client.get("/api/v1/admin/system/health", headers=a)).json()
    assert h["memory"]["total"] > 0 and h["cpu"]["cores"] >= 1 and len(h["postgres"]["databases"]) == 2
    assert {d["name"] for d in h["postgres"]["databases"]} == {"psf_accounts", "psf_apex"} and "healthy" in h["backups"]
    assert (await client.get("/api/v1/admin/system/health", headers=H(tokens["staff"]))).status_code == 403
    n = await client.post("/api/v1/admin/system/security/notices", headers=a,
                          json={"title": "Phishing mail", "body": "Fake invoice emails seen", "severity": "high"})
    nid = n.json()["notice_id"]
    sec = (await client.get("/api/v1/admin/system/security", headers=a)).json()
    assert sec["notices"][0]["title"] == "Phishing mail" and "failed_logins_24h" in sec
    await client.patch(f"/api/v1/admin/system/security/notices/{nid}", headers=a, json={"status": "resolved"})
    k = (await client.get("/api/v1/admin/system/knowledge", headers=a)).json()
    assert len(k["items"]) == 9 and "outside AI" in k["policy"]
    async with AccountsSession() as s:
        await s.execute(text("DELETE FROM security_notices WHERE notice_id = :n"), {"n": nid})
        await s.commit()


async def test_success_stories(client, tokens):
    a = H(tokens["admin"])
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM success_stories WHERE slug LIKE 'pytest-%'"))
        await s.commit()
    body = {"slug": "pytest-coffee", "title_en": "From farm to export", "person_name": "Aline U.", "organization": "Huye Coffee Co.",
            "quote_en": "PSF connected us with buyers in Dubai.", "story_en": "## Start\nWe began small.",
            "impact": [{"value": "3x", "label": "Export volume"}], "status": "draft",
            "video_url": "https://www.youtube.com/watch?v=abc"}
    assert (await client.post("/api/v1/content/stories", headers=a, json={**body, "video_url": "https://evil.example/v"})).status_code == 422
    r = await client.post("/api/v1/content/stories", headers=a, json=body)
    assert r.status_code == 201
    sid = r.json()["story_id"]
    assert (await client.get("/api/v1/public/stories/pytest-coffee")).status_code == 404
    await client.put(f"/api/v1/content/stories/{sid}", headers=a, json={**body, "status": "published", "is_featured": True})
    pub = (await client.get("/api/v1/public/stories")).json()
    assert pub["stories"][0]["slug"] == "pytest-coffee" and "story_en" not in pub["stories"][0] and "testimonials" in pub
    one = (await client.get("/api/v1/public/stories/pytest-coffee")).json()
    assert one["impact"][0]["value"] == "3x" and one["published_at"]
    assert (await client.get("/api/v1/public/stories/Bad_Slug")).status_code == 404
    assert (await client.post("/api/v1/content/stories", headers=a, json=body)).status_code == 409
    v = await client.post("/api/v1/public/views", json={"path": "/stories/pytest-coffee"},
                          headers={"user-agent": f"Mozilla/5.0 (X11; Linux x86_64) Chrome/130 run{secrets.token_hex(4)}"})
    assert v.json()["counted"] is True
    assert (await client.get(f"/api/v1/content/stories/{sid}", headers=a)).json()["view_count"] == 1
    await client.delete(f"/api/v1/content/stories/{sid}", headers=a)


async def test_cluster_history_with_external_leaders(client, tokens):
    a = H(tokens["admin"])
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM clusters WHERE cluster_code = 'PYTEST'"))
        cid = (await s.execute(text("INSERT INTO clusters (cluster_code, slug, name_en, status, associations_publicly_visible, "
                                    "display_order, metadata) VALUES ('PYTEST', 'pytest-agri', 'Pytest Agriculture', 'active', true, 99, '{}') "
                                    "RETURNING cluster_id"))).scalar_one()
        await s.commit()
    url = f"/api/v1/content/clusters/{cid}/leaders"
    past = await client.post(url, headers=a, json={"leader_name": "Jean Past", "organization": "Agro Ltd", "title": "Chairperson",
                                                    "term_start": "2021-01-01", "term_end": "2023-12-31"})
    assert past.status_code == 201, past.text
    overlap = await client.post(url, headers=a, json={"leader_name": "Overlap", "title": "Chairperson",
                                                       "term_start": "2023-06-01", "term_end": "2024-01-31"})
    assert overlap.status_code == 409
    cur = await client.post(url, headers=a, json={"leader_name": "Marie Now", "organization": "Farm Co", "title": "Chairperson",
                                                   "term_start": "2024-01-01"})
    assert cur.status_code == 201
    assert (await client.post(url, headers=a, json={"title": "Chairperson", "term_start": "2025-01-01"})).status_code == 422
    leaders = (await client.get(url, headers=a)).json()
    assert [(x["staff_name_cached"], x["is_current"], x["organization"]) for x in sorted(leaders, key=lambda x: x["term_start"])] == [
        ("Jean Past", False, "Agro Ltd"), ("Marie Now", True, "Farm Co")]
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM clusters WHERE cluster_id = :c"), {"c": cid})
        await s.commit()
