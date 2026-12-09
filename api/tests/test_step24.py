"""Step 24 (GUIDE-029): event address/placeholder/registration, former leaders, publisher override."""
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import delete, text

from tests.conftest import login


def H(t):
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture
async def evs(client):
    from app.db.engines import ApexSession
    from app.models import Event
    now = datetime.now(timezone.utc)

    async def clean():
        async with ApexSession() as db:
            await db.execute(delete(Event).where(Event.slug.like("pytest24-%")))
            await db.commit()
    await clean()
    async with ApexSession() as db:
        draft = Event(slug="pytest24-draft", title_en="Draft forum", event_type="forum", status="draft",
                      is_publicly_visible=True, created_at=now, updated_at=now, author_user_id=1,
                      starts_at=now + timedelta(days=20), description_en="Dates and venue are being confirmed with X.",
                      extra_metadata={"placeholder": True})
        pub = Event(slug="pytest24-gbf", title_en="GBF", event_type="gbf", status="published", published_at=now,
                    is_publicly_visible=True, created_at=now, updated_at=now, author_user_id=1,
                    starts_at=now + timedelta(days=30), extra_metadata={})
        db.add_all([draft, pub])
        await db.commit()
        ids = {"draft": draft.event_id, "pub": pub.event_id}
    yield ids
    await clean()


async def test_slug_changes_until_published_and_placeholder_clears(client, users, evs):
    h = H(await login(client, "admin"))
    r = await client.patch(f"/api/v1/content/events/{evs['draft']}", headers=h,
                           json={"slug": "pytest24-draft-2026", "starts_at": "2026-12-30T09:00:00+02:00", "is_all_day": True})
    assert r.status_code == 200, r.text
    d = r.json()
    assert d["slug"] == "pytest24-draft-2026" and d["is_all_day"] is True and d["slug_locked"] is False
    async with __import__("app.db.engines", fromlist=["ApexSession"]).ApexSession() as db:
        meta, desc = (await db.execute(text("SELECT metadata, description_en FROM events WHERE event_id = :i"),
                                       {"i": evs["draft"]})).one()
    assert "placeholder" not in meta and desc is None
    r = await client.patch(f"/api/v1/content/events/{evs['pub']}", headers=h, json={"slug": "pytest24-gbf-new"})
    assert r.status_code == 409 and "published" in r.json()["detail"]
    r = await client.patch(f"/api/v1/content/events/{evs['draft']}", headers=h, json={"slug": "pytest24-gbf"})
    assert r.status_code == 409


async def test_self_registration_flow(client, users, evs):
    h = H(await login(client, "admin"))
    r = await client.patch(f"/api/v1/content/events/{evs['pub']}", headers=h, json={
        "registration": {"mode": "self", "fields": ["Position", "", "Sector", "Too many"], "open": True},
        "attendee_capacity": 2})
    assert r.status_code == 200 and r.json()["registration"]["fields"] == ["Position", "Sector", "Too many"]
    f = (await client.get("/api/v1/public/events/pytest24-gbf/registration")).json()
    assert f["mode"] == "self" and f["open"] is True
    body = {"full_name": "Aline Uwase", "phone": "0788 123 456", "company": "Aline Ltd", "extra": {"Position": "CEO", "Hack": "x"}}
    assert (await client.post("/api/v1/public/events/pytest24-gbf/register", json=body)).status_code == 201
    again = await client.post("/api/v1/public/events/pytest24-gbf/register", json=body)
    assert again.status_code == 201 and "already registered" in again.json()["message"]
    assert (await client.post("/api/v1/public/events/pytest24-gbf/register", json={**body, "phone": "0788000111"})).status_code == 201
    full = await client.post("/api/v1/public/events/pytest24-gbf/register", json={**body, "phone": "0788000222"})
    assert full.status_code == 409 and "full" in full.json()["detail"]
    lst = (await client.get(f"/api/v1/content/events/{evs['pub']}/registrations", headers=h)).json()
    assert lst["total"] == 2 and lst["items"][-1]["extra"] == {"Position": "CEO"}
    csv = await client.get(f"/api/v1/content/events/{evs['pub']}/registrations.csv", headers=h)
    assert csv.status_code == 200 and "Aline Uwase" in csv.text and "Position" in csv.text
    staff = H(await login(client, "staff"))
    assert (await client.get(f"/api/v1/content/events/{evs['pub']}/registrations", headers=staff)).status_code == 403
    # not open on a draft / unknown event
    assert (await client.get("/api/v1/public/events/pytest24-draft/registration")).status_code == 404


async def test_only_it_changes_publisher_and_date(client, users):
    from app.db.engines import ApexSession
    from app.models import Article
    now = datetime.now(timezone.utc)
    async with ApexSession() as db:
        await db.execute(delete(Article).where(Article.slug == "pytest24-art"))
        a = Article(slug="pytest24-art", title_en="Old news", body_en="x", status="draft", author_user_id=users["admin"],
                    author_name_cached="Admin", created_at=now, updated_at=now)
        db.add(a)
        await db.commit()
        aid = a.article_id
    try:
        admin = H(await login(client, "admin"))
        r = await client.patch(f"/api/v1/content/articles/{aid}", headers=admin,
                               json={"author_user_id": users["staff"], "published_at": "2025-03-01T09:00:00+02:00"})
        assert r.status_code == 200, r.text
        assert r.json()["author_user_id"] == users["staff"] and r.json()["published_at"].startswith("2025-03-01")
        authors = await client.get("/api/v1/content/authors", headers=admin)
        assert authors.status_code == 200 and isinstance(authors.json(), list)
    finally:
        async with ApexSession() as db:
            await db.execute(delete(Article).where(Article.slug == "pytest24-art"))
            await db.commit()


async def test_former_leaders_not_listed_but_reachable(client, users):
    """GUIDE-029 fixes: former leaders are off the website pages; their own URL and the assistant still work."""
    from app.db.session import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        await db.execute(text("UPDATE accounts SET is_public_visible = true WHERE user_id = :u"), {"u": users["inactive"]})
        await db.execute(text(
            "INSERT INTO employment_timeline (user_id, position_code, department_code, role_code, started_at, ended_at, notes, created_at) "
            "VALUES (:u, 'BD01', 'DP08', 'R07', '2011-07-22', '2013-01-31', 'Former Chairperson of the Board', now())"), {"u": users["inactive"]})
        await db.commit()
    d = (await client.get("/api/v1/public/leadership")).json()
    assert "former" not in d
    listed = [p["username"] for p in d["board"]] + [p["username"] for t in d["management"]["tiers"] for p in t["people"]]
    assert "pytest.inactive" not in listed
    p = await client.get("/api/v1/public/leadership/pytest.inactive")
    assert p.status_code == 200, p.text
    p = p.json()
    assert p["former"] is True and p["title"] == "Former Chairperson of the Board"
    assert p["former_roles"][0]["from"] == "2011-07-22" and p["former_roles"][0]["to"] == "2013-01-31"
    assert p["contact_email"] is None and p["socials"]["office_email"] is None and p["allow_email_request"] is False
    assert "email" not in p and "phone" not in p
    r = await client.post("/api/v1/public/leadership-contact/pytest.inactive", json={})
    assert r.status_code in (404, 422)
    from app.modules.assistant import engine
    engine._PEOPLE_CACHE = (0, [])
    people = await engine._public_people()
    f = [x for x in people if x.get("former") and x["username"] == "pytest.inactive"]
    assert f and "no longer holds this role" in engine._intro(f[0], "en")
    engine._PEOPLE_CACHE = (0, [])
    # someone archived/inactive without a past leadership seat stays hidden
    async with AsyncSessionLocal() as db:
        await db.execute(text("DELETE FROM employment_timeline WHERE user_id = :u"), {"u": users["inactive"]})
        await db.commit()
    assert (await client.get("/api/v1/public/leadership/pytest.inactive")).status_code == 404
