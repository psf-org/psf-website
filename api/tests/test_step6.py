from datetime import date

import pytest
from sqlalchemy import text

from app.db.engines import AccountsSession
from app.modules.work.periods import custom_window, period_title
from tests.conftest import login


def H(t: str) -> dict:
    return {"Authorization": f"Bearer {t}"}


def test_custom_windows_and_titles():
    assert custom_window("quarterly", date(2026, 1, 15), date(2026, 4, 14)) == (date(2026, 1, 15), date(2026, 4, 14))
    with pytest.raises(ValueError):
        custom_window("monthly", date(2026, 1, 1), date(2026, 3, 1))
    with pytest.raises(ValueError):
        custom_window("monthly", date(2026, 2, 1), date(2026, 1, 1))
    assert period_title("quarterly", date(2026, 4, 1), date(2026, 6, 30)) == "Quarterly report, Q2 2026"
    assert period_title("quarterly", date(2026, 1, 15), date(2026, 4, 14)) == "Quarterly report, 15 Jan – 14 Apr 2026"
    assert period_title("yearly", date(2026, 1, 1), date(2026, 12, 31)) == "Annual report, 2026"


@pytest.fixture(scope="module")
async def ids(users):
    async with AccountsSession() as s:
        await s.execute(text("DELETE FROM work_reports WHERE user_id IN (SELECT user_id FROM accounts WHERE username LIKE 'pytest.%')"))
        await s.execute(text("DELETE FROM report_templates WHERE name LIKE 'pytest %'"))
        await s.execute(text("DELETE FROM user_privileges WHERE user_id IN (SELECT user_id FROM accounts WHERE username LIKE 'pytest.%')"))
        await s.commit()
    yield users
    async with AccountsSession() as s:
        await s.execute(text("DELETE FROM report_templates WHERE name LIKE 'pytest %'"))
        await s.execute(text("DELETE FROM user_privileges WHERE user_id IN (SELECT user_id FROM accounts WHERE username LIKE 'pytest.%')"))
        await s.execute(text("UPDATE accounts SET position_code = NULL, department_code = NULL, is_public_visible = false, "
                             "email = username || '@psf.org.rw' WHERE username LIKE 'pytest.%'"))
        await s.commit()


async def test_report_with_own_dates(client, ids):
    s = H(await login(client, "staff"))
    r = await client.post("/api/v1/me/reports", headers=s, json={"period_type": "quarterly", "start": "2026-01-15", "end": "2026-04-14"})
    assert r.status_code == 201, r.text
    assert r.json()["title"] == "Quarterly report, 15 Jan – 14 Apr 2026" and r.json()["period_end"] == "2026-04-14"
    too_long = await client.post("/api/v1/me/reports", headers=s, json={"period_type": "monthly", "start": "2026-01-01", "end": "2026-03-31"})
    assert too_long.status_code == 422 and "45 days" in too_long.json()["detail"]
    half = await client.post("/api/v1/me/reports", headers=s, json={"period_type": "monthly", "start": "2026-01-01"})
    assert half.status_code == 422
    year = await client.post("/api/v1/me/reports", headers=s, json={"period_type": "yearly", "anchor": "2026-11-18"})
    assert year.status_code == 201 and year.json()["period_start"] == "2026-01-01" and year.json()["period_end"] == "2026-12-31"


async def test_template_manager_privilege(client, ids):
    s = H(await login(client, "staff"))
    body = {"name": "pytest yearly review", "department_code": "DP02", "intro": "End of year", "period_types": ["yearly"],
            "sections": [{"key": "done", "title": "Done", "statuses": ["done"], "types": [], "hint": ""}]}
    assert (await client.post("/api/v1/work/templates", headers=s, json=body)).status_code == 403
    async with AccountsSession() as db:
        await db.execute(text("INSERT INTO user_privileges (user_id, privilege_id, effect, scope, reason) "
                              "SELECT :u, privilege_id, 'grant', 'all', 'pytest' FROM privileges WHERE privilege_name = 'report_template_manage'"),
                         {"u": ids["staff"]})
        await db.commit()
    created = await client.post("/api/v1/work/templates", headers=s, json=body)
    assert created.status_code == 201, created.text
    assert created.json()["period_types"] == ["yearly"] and created.json()["department_code"] == "DP02"
    listed = (await client.get("/api/v1/work/templates?all_departments=true", headers=s)).json()["items"]
    assert any(t["name"] == "pytest yearly review" for t in listed)
    async with AccountsSession() as db:
        await db.execute(text("UPDATE accounts SET department_code = 'DP02' WHERE user_id = :u"), {"u": ids["staff"]})
        await db.commit()
    wrong = await client.post("/api/v1/me/reports", headers=s,
                              json={"period_type": "monthly", "anchor": "2026-05-05", "template_id": created.json()["template_id"]})
    assert wrong.status_code == 422


async def test_leadership_tiers_and_private_email(client, ids):
    admin = H(await login(client, "admin"))
    async with AccountsSession() as db:
        await db.execute(text("UPDATE accounts SET position_code = 'PS30', department_code = 'DP01', is_public_visible = true, "
                              "email = 'pytest.staff.private@example.com', metadata = metadata || '{\"title_override\": \"Acting Head of M&E\"}' "
                              "WHERE user_id = :u"), {"u": ids["staff"]})
        await db.commit()
    pos = await client.patch("/api/v1/positions/PS30", headers=admin, json={"leadership_tier": "senior", "leadership_order": 3})
    assert pos.status_code == 200 and pos.json()["leadership_tier"] == "senior"
    d = (await client.get("/api/v1/public/leadership")).json()
    tiers = {t["key"]: t for t in d["management"]["tiers"]}
    assert [t["key"] for t in d["management"]["tiers"]] == ["ceo", "deputy", "executive", "director", "senior"]
    me = next(p for p in tiers["senior"]["people"] if p["user_id"] == ids["staff"])
    assert me["title"] == "Acting Head of M&E" and me["socials"]["office_email"] is None
    off = await client.patch("/api/v1/positions/PS30", headers=admin, json={"leadership_tier": "none"})
    assert off.json()["leadership_tier"] is None
    d = (await client.get("/api/v1/public/leadership")).json()
    assert all(p["user_id"] != ids["staff"] for t in d["management"]["tiers"] for p in t["people"])
    staff_ids = [p["user_id"] for g in d["staff"]["groups"] for sg in g["subgroups"] for p in sg["people"]]
    assert ids["staff"] not in staff_ids            # GUIDE-024: team members are off the website by default
    async with AccountsSession() as db:
        await db.execute(text("UPDATE accounts SET metadata = metadata || '{\"public_staff_page\": \"show\"}' WHERE user_id = :u"),
                         {"u": ids["staff"]})
        await db.commit()
    d = (await client.get("/api/v1/public/leadership")).json()
    staff_ids = [p["user_id"] for g in d["staff"]["groups"] for sg in g["subgroups"] for p in sg["people"]]
    assert ids["staff"] in staff_ids                # … unless HR shows them
    async with AccountsSession() as db:
        await db.execute(text("UPDATE accounts SET metadata = metadata - 'public_staff_page' WHERE user_id = :u"), {"u": ids["staff"]})
        await db.commit()
    await client.patch("/api/v1/positions/PS30", headers=admin, json={"leadership_tier": "senior", "leadership_order": 3})
