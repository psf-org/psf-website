import pytest
from sqlalchemy import text

from app.db.engines import ApexSession
from app.services import revalidate
from app.services.analytics import normalize_path, visitor_hash
from tests.conftest import login

BROWSER = {"user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/156.0 Safari/537.36"}
PHONE = {"user-agent": "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/156.0 Mobile Safari/537.36"}


@pytest.fixture
async def article():
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM page_views WHERE path LIKE '/publications/pytest-%' OR path LIKE '/pytest%'"))
        await s.execute(text("DELETE FROM articles WHERE slug LIKE 'pytest-%'"))
        await s.execute(text(
            "INSERT INTO articles (slug, title_en, body_en, status, published_at, author_user_id, is_public_visible,"
            " view_count) VALUES ('pytest-news', 'Pytest News', 'Body', 'published', now(), 1, true, 0),"
            " ('pytest-draft', 'Pytest Draft', 'Body', 'draft', NULL, 1, true, 0)"))
        await s.commit()
    yield
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM page_views WHERE path LIKE '/publications/pytest-%' OR path LIKE '/pytest%'"))
        await s.execute(text("DELETE FROM articles WHERE slug LIKE 'pytest-%'"))
        await s.commit()


async def _views(slug: str) -> int:
    async with ApexSession() as s:
        return (await s.execute(text("SELECT view_count FROM articles WHERE slug=:s"), {"s": slug})).scalar_one()


async def _rows(path: str) -> int:
    async with ApexSession() as s:
        return (await s.execute(text("SELECT count(*) FROM page_views WHERE path=:p"), {"p": path})).scalar_one()


def test_normalize_path():
    assert normalize_path("/Publications/Pytest-News/?utm=x#top") == "/publications/pytest-news"
    assert normalize_path("/") == "/"
    for bad in ("", "publications", "//evil.com", "/api/v1/public/posts", "/_next/static/x.js", "/uploads/a.jpg"):
        assert normalize_path(bad) is None


def test_visitor_hash_rotates_daily_and_hides_ip():
    a = visitor_hash("198.51.100.7", "UA", day="2026-11-03")
    assert a == visitor_hash("198.51.100.7", "UA", day="2026-11-03")
    assert a != visitor_hash("198.51.100.7", "UA", day="2026-11-04")
    assert "198.51.100.7" not in a and len(a) == 64


async def test_article_view_counted_once_per_visitor(client, article):
    url = "/api/v1/public/views"
    body = {"path": "/publications/pytest-news?ref=share", "language": "en-US"}
    r = await client.post(url, json=body, headers=BROWSER)
    assert r.status_code == 200 and r.json() == {"ok": True, "counted": True}
    assert (await client.post(url, json=body, headers=BROWSER)).json()["counted"] is False
    assert (await client.post(url, json=body, headers=PHONE)).json()["counted"] is True
    assert await _views("pytest-news") == 2
    assert await _rows("/publications/pytest-news") == 2
    detail = (await client.get("/api/v1/public/posts/pytest-news")).json()
    assert detail["view_count"] == 2
    assert await _views("pytest-news") == 2


async def test_bots_drafts_and_prefetch_do_not_count(client, article):
    url = "/api/v1/public/views"
    bot = await client.post(url, json={"path": "/publications/pytest-news"}, headers={"user-agent": "Googlebot/2.1"})
    assert bot.json()["counted"] is False
    pre = await client.post(url, json={"path": "/publications/pytest-news"}, headers={**BROWSER, "sec-purpose": "prefetch"})
    assert pre.json()["counted"] is False
    assert await _views("pytest-news") == 0
    assert (await client.post(url, json={"path": "/publications/pytest-draft"}, headers=BROWSER)).json()["counted"]
    assert await _views("pytest-draft") == 0
    assert (await client.post(url, json={"path": "/api/v1/x"}, headers=BROWSER)).json()["counted"] is False
    assert (await client.post(url, json={"path": "/pytest-page"}, headers=BROWSER)).json()["counted"] is True


async def test_old_beacon_shape_still_accepted(client, article):
    r = await client.post("/api/v1/public/views", headers=BROWSER,
                          json={"path": "/pytest-old", "session_id": "abcdef0123456789", "referrer": "https://www.google.com/x"})
    assert r.status_code == 200 and r.json()["counted"] is True


@pytest.fixture
async def missions():
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM trade_missions WHERE slug LIKE 'pytest-tm-%'"))
        await s.execute(text(
            "INSERT INTO trade_missions (mission_code, slug, title_en, destination_country, departure_date, return_date,"
            " registration_deadline, status, visibility, share_token, max_participants) VALUES"
            " ('PYT-PUB','pytest-tm-public','Public','Kenya', current_date+30, current_date+35, NULL, 'open','public','pytesttokenpublic0000000000', NULL),"
            " ('PYT-LNK','pytest-tm-link','Private','Dubai', current_date+30, current_date+35, NULL, 'open','link','pytesttokenlink000000000000', 2),"
            " ('PYT-HID','pytest-tm-hidden','Hidden','Ghana', current_date+30, current_date+35, NULL, 'open','hidden','pytesttokenhidden0000000000', NULL),"
            " ('PYT-OLD','pytest-tm-late','Late','Egypt', current_date+30, current_date+35, current_date-1, 'open','public','pytesttokenlate000000000000', NULL)"))
        await s.commit()
    yield
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM trade_missions WHERE slug LIKE 'pytest-tm-%'"))
        await s.commit()


async def test_trade_mission_visibility(client, missions):
    listed = {m["slug"] for m in (await client.get("/api/v1/public/trade-missions")).json()}
    assert "pytest-tm-public" in listed and "pytest-tm-link" not in listed and "pytest-tm-hidden" not in listed
    assert (await client.get("/api/v1/public/trade-missions/pytest-tm-link")).status_code == 404
    assert (await client.get("/api/v1/public/trade-missions/pytest-tm-hidden")).status_code == 404
    inv = await client.get("/api/v1/public/trade-missions/invite/pytesttokenlink000000000000")
    assert inv.status_code == 200 and inv.json()["is_private"] is True and inv.json()["accepts_registrations"] is True
    assert "share_token" not in inv.json()
    assert (await client.get("/api/v1/public/trade-missions/invite/pytesttokenhidden0000000000")).status_code == 404
    assert (await client.get("/api/v1/public/trade-missions/invite/short")).status_code == 404


async def test_private_link_registration_and_capacity(client, missions):
    url = "/api/v1/public/trade-missions/invite/pytesttokenlink000000000000/register-interest"
    statuses = []
    for i in range(3):
        r = await client.post(url, json={"registrant_name": f"Person {i}", "registrant_email": f"p{i}@example.rw"})
        assert r.status_code == 200
        statuses.append(r.json()["status"])
    assert statuses == ["interested", "interested", "waitlisted"]
    assert (await client.post("/api/v1/public/trade-missions/pytest-tm-link/register-interest",
                              json={"registrant_name": "Sneaky", "registrant_email": "s@example.rw"})).status_code == 404
    late = await client.post("/api/v1/public/trade-missions/pytest-tm-late/register-interest",
                             json={"registrant_name": "Too Late", "registrant_email": "late@example.rw"})
    assert late.status_code == 409
    bad = await client.post(url, json={"registrant_name": "   ", "registrant_email": "x@example.rw"})
    assert bad.status_code == 422


async def test_admin_link_rotation_and_registrations(client, users, missions):
    token = await login(client, "admin")
    h = {"Authorization": f"Bearer {token}"}
    rows = (await client.get("/api/v1/content/trade-missions", headers=h)).json()
    link = next(m for m in rows if m["slug"] == "pytest-tm-link")
    assert link["share_token"] == "pytesttokenlink000000000000" and link["visibility"] == "link"
    await client.post("/api/v1/public/trade-missions/invite/pytesttokenlink000000000000/register-interest",
                      json={"registrant_name": "Grace Uwera", "registrant_email": "grace@example.rw"})
    regs = (await client.get(f"/api/v1/content/trade-missions/{link['mission_id']}/registrations", headers=h)).json()
    assert len(regs) == 1 and regs[0]["source"] == "private_link"
    cancel = await client.patch(f"/api/v1/content/trade-missions/{link['mission_id']}/registrations/{regs[0]['registration_id']}",
                                json={"status": "cancelled"}, headers=h)
    assert cancel.status_code == 200 and cancel.json()["status"] == "cancelled"
    rotated = (await client.post(f"/api/v1/content/trade-missions/{link['mission_id']}/share-link", headers=h)).json()
    assert rotated["share_token"] != "pytesttokenlink000000000000" and rotated["current_participants"] == 0
    assert (await client.get("/api/v1/public/trade-missions/invite/pytesttokenlink000000000000")).status_code == 404
    assert (await client.get(f"/api/v1/public/trade-missions/invite/{rotated['share_token']}")).status_code == 200
    staff = await login(client, "staff")
    denied = await client.post(f"/api/v1/content/trade-missions/{link['mission_id']}/share-link",
                               headers={"Authorization": f"Bearer {staff}"})
    assert denied.status_code == 403


async def test_admin_create_validates(client, users, missions):
    h = {"Authorization": f"Bearer {await login(client, 'admin')}"}
    base = {"mission_code": "PYT-NEW", "slug": "pytest-tm-new", "title_en": "New", "destination_country": "Kenya",
            "departure_date": "2027-02-10", "return_date": "2027-02-01"}
    assert (await client.post("/api/v1/content/trade-missions", json=base, headers=h)).status_code == 422
    ok = await client.post("/api/v1/content/trade-missions", json={**base, "return_date": "2027-02-14", "visibility": "link"}, headers=h)
    assert ok.status_code == 201 and len(ok.json()["share_token"]) >= 30
    dup = await client.post("/api/v1/content/trade-missions", json={**base, "return_date": "2027-02-14"}, headers=h)
    assert dup.status_code == 409


@pytest.fixture
async def testimonials():
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM inbox_messages WHERE submitter_name LIKE 'Pytest T%'"))
        await s.execute(text(
            "INSERT INTO inbox_messages (category, body, submitter_name, submitter_email, status, metadata, submitted_at, created_at, updated_at)"
            " VALUES ('testimonial','Approved words','Pytest T1','t1@example.rw','new', jsonb_build_object('rating', 5), now(), now(), now()),"
            " ('testimonial','Pending words','Pytest T2','t2@example.rw','new','{}', now(), now(), now())"))
        await s.commit()
    yield
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM inbox_messages WHERE submitter_name LIKE 'Pytest T%'"))
        await s.commit()


async def test_approved_testimonial_appears_without_resolving(client, users, testimonials):
    def names(resp):
        return {i["submitter_name"] for i in resp.json()["items"]}
    assert not names(await client.get("/api/v1/public/testimonials?limit=50")) & {"Pytest T1", "Pytest T2"}
    h = {"Authorization": f"Bearer {await login(client, 'admin')}"}
    inbox = (await client.get("/api/v1/admin/inbox?category=testimonial&size=100", headers=h)).json()["items"]
    mid = next(m["message_id"] for m in inbox if m["submitter_name"] == "Pytest T1")
    r = await client.post(f"/api/v1/admin/inbox/{mid}/testimonial-approval",
                          json={"approved": True, "display_text": "Edited words"}, headers=h)
    assert r.status_code == 200
    items = (await client.get("/api/v1/public/testimonials?limit=50")).json()["items"]
    t1 = next(i for i in items if i["submitter_name"] == "Pytest T1")
    assert t1["body"] == "Edited words" and t1["rating"] == 5
    assert "Pytest T2" not in {i["submitter_name"] for i in items}


def test_revalidate_tag_mapping():
    assert revalidate.tags_for("POST", "/api/v1/content/articles/5/status", 200) == ("posts",)
    assert revalidate.tags_for("PATCH", "/api/v1/content/trade-missions/3", 200) == ("trade-missions",)
    assert revalidate.tags_for("POST", "/api/v1/admin/inbox/9/testimonial-approval", 200) == ("testimonials", "stories")
    assert revalidate.tags_for("PUT", "/api/v1/me/business-card", 200) == ("staff-cards",)
    assert revalidate.tags_for("PUT", "/api/v1/content/stories/2", 200) == ("stories",)
    assert revalidate.tags_for("GET", "/api/v1/content/articles", 200) == ()
    assert revalidate.tags_for("POST", "/api/v1/content/articles", 422) == ()
    assert revalidate.tags_for("POST", "/api/v1/content/articles-extra", 200) == ()


async def test_revalidate_posts_tags(monkeypatch):
    import httpx

    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["secret"] = request.headers.get("x-revalidate-secret")
        seen["body"] = request.read().decode()
        return httpx.Response(200, json={"ok": True})

    real = httpx.AsyncClient
    monkeypatch.setattr(revalidate.httpx, "AsyncClient", lambda **kw: real(transport=httpx.MockTransport(handler), **kw))
    monkeypatch.setattr(revalidate.settings, "REVALIDATE_SECRET", "s3cret")
    monkeypatch.setattr(revalidate.settings, "PUBLIC_REVALIDATE_URL", "http://127.0.0.1:3001/api/revalidate")
    assert await revalidate.revalidate_public(tags=("posts",)) is True
    assert seen["secret"] == "s3cret" and __import__("json").loads(seen["body"])["tags"] == ["posts"]
    monkeypatch.setattr(revalidate.settings, "REVALIDATE_SECRET", "")
    assert await revalidate.revalidate_public(tags=("posts",)) is False
