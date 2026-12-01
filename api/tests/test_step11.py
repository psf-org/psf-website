"""Step 11: preview-only dashboard pages, HR insights for HR only."""
from app.modules.access.menu import ITEMS, build_menu, preview_blocked
from tests.conftest import login


def H(t):
    return {"Authorization": f"Bearer {t}"}


def test_preview_items_hidden_for_everyone_but_preview_users():
    items = ["content.banners", "people.hr", "no.such.key"]
    assert preview_blocked("gad", items, ["gad"]) == set()
    assert preview_blocked("GAD", items, ["gad"]) == set()
    assert preview_blocked("william.buningwire", items, ["gad"]) == {"content.banners", "people.hr"}
    privs = {"post_create", "banner_manage", "hr_insights"}
    keys = lambda menu: {i["key"] for g in menu for i in g["items"]}  # noqa: E731
    open_menu = build_menu(privileges=privs, extra=set(), role_code="R03", hidden=set())
    gated = build_menu(privileges=privs, extra=set(), role_code="R03", hidden=set(), preview={"content.banners"})
    assert "content.banners" in keys(open_menu) and "content.banners" not in keys(gated)
    assert "content.articles" in keys(gated)


def test_hr_insights_menu_needs_hr_insights():
    assert ITEMS["people.hr"].any == ("hr_insights",)


async def test_hr_stats_and_ceo_share_are_hr_only(client, users):
    admin, staff = H(await login(client, "admin")), H(await login(client, "staff"))
    assert (await client.get("/api/v1/people/hr/stats", headers=staff)).status_code == 403
    assert (await client.get("/api/v1/people/hr/stats", headers=admin)).status_code == 200
    assert (await client.get("/api/v1/people/hr/ceo-access", headers=staff)).status_code == 403
    r = await client.get("/api/v1/people/hr/ceo-access", headers=admin)
    assert r.status_code == 200 and {"ceo", "active"} <= set(r.json())
    assert (await client.post("/api/v1/people/hr/ceo-access", headers=staff, json={"days": 3})).status_code == 403
    assert (await client.post("/api/v1/people/hr/ceo-access", headers=admin, json={"days": 99})).status_code == 422


async def test_menu_reports_preview_pages(client, users):
    r = await client.get("/api/v1/me/menu", headers=H(await login(client, "admin")))
    assert r.status_code == 200 and isinstance(r.json()["preview"], list)


async def test_views_report_has_articles_and_sections(client, users):
    r = await client.get("/api/v1/analytics/views?days=30", headers=H(await login(client, "admin")))
    assert r.status_code == 200, r.text
    assert {"top_articles", "sections", "referrers"} <= set(r.json())
