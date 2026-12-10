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
    assert p["former"] is True and p["title"] == "Chairperson of the Board"   # "Former" is a label, not the title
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


async def test_one_person_per_seat_and_former_by_date(client, users):
    """GUIDE-029 (SMS-Leader-Fix): who shows depends on the dates. Two holders of one Director seat → the most recent
    start is listed, the other becomes former (URL + AI only). A mandate with an end date in the past → off the pages.
    Taking a seat (rotate) ends the previous holder's mandate that day; a start before theirs is refused."""
    from datetime import date, timedelta
    from app.db.session import AsyncSessionLocal
    from app.modules.assistant import engine
    from app.services.staff_lifecycle import rotate_staff
    a, b = users["admin"], users["staff"]
    async with AsyncSessionLocal() as db:
        for uid, start in ((a, date(2020, 1, 6)), (b, date(2025, 2, 3))):
            await db.execute(text("UPDATE accounts SET position_code = 'PS12', department_code = 'DP01', "
                                  "is_public_visible = true, firstname = 'Seat', lastname = :l WHERE user_id = :u"),
                             {"u": uid, "l": "ONE" if uid == a else "TWO"})
            await db.execute(text(
                "INSERT INTO employment_timeline (user_id, position_code, department_code, role_code, started_at, created_at) "
                "SELECT user_id, 'PS12', 'DP01', role_code, :s, now() FROM accounts WHERE user_id = :u"),
                {"u": uid, "s": start})
        await db.commit()
    try:
        def names(d):
            return [p["name"] for t in d["management"]["tiers"] for p in t["people"]]
        d = (await client.get("/api/v1/public/leadership")).json()
        assert "Seat TWO" in names(d) and "Seat ONE" not in names(d)
        one = (await client.get("/api/v1/public/leadership/pytest.admin")).json()
        assert one["former"] is True and one["former_roles"][0]["from"] == "2020-01-06" \
            and one["former_roles"][0]["to"] == "2025-02-03"
        engine._PEOPLE_CACHE = (0, [])
        people = await engine._public_people()
        now = engine._match("Director of Policy Analysis", people)
        was = engine._match("Director of Policy Analysis", people, past=True)
        assert [p["name"] for p in now] == ["Seat TWO"] and [p["name"] for p in was] == ["Seat ONE"]
        ans = await engine._who_is("Who was the Director of Policy Analysis?", "en")
        assert "Seat ONE" in ans.text and "no longer holds this role" in ans.text
        # TWO leaves yesterday (end date given) → off the pages; ONE is not "current" again by accident? ONE still has
        # an open mandate, so ONE is the holder again (HR ends ONE's mandate, as for anyone who left)
        async with AsyncSessionLocal() as db:
            await db.execute(text("UPDATE employment_timeline SET ended_at = :e WHERE user_id = :u AND ended_at IS NULL"),
                             {"u": b, "e": date.today() - timedelta(days=1)})
            await db.commit()
        engine._PEOPLE_CACHE = (0, [])
        d = (await client.get("/api/v1/public/leadership")).json()
        assert "Seat TWO" not in names(d)
        two = (await client.get("/api/v1/public/leadership/pytest.staff")).json()
        assert two["former"] is True and two["title"] == "Director of Policy Analysis"
        # rotate: ONE takes PS13 while TWO holds it since 2025 → refused before that date, TWO ended on the start day
        async with AsyncSessionLocal() as db:
            await db.execute(text("UPDATE accounts SET position_code = 'PS13' WHERE user_id = :u"), {"u": b})
            await db.execute(text(
                "INSERT INTO employment_timeline (user_id, position_code, department_code, role_code, started_at, created_at) "
                "SELECT user_id, 'PS13', 'DP01', role_code, DATE '2025-06-02', now() FROM accounts WHERE user_id = :u"),
                {"u": b})
            await db.commit()
        async with AsyncSessionLocal() as db:
            from fastapi import HTTPException
            try:
                await rotate_staff(db, user_id=a, position_code="PS13", actor_id=a, start_date=date(2025, 1, 1))
                raise AssertionError("an overlapping start must be refused")
            except HTTPException as e:
                assert e.status_code == 409 and "Seat TWO" in e.detail
        async with AsyncSessionLocal() as db:
            await rotate_staff(db, user_id=a, position_code="PS13", actor_id=a, start_date=date(2026, 1, 5))
            end = (await db.execute(text("SELECT ended_at FROM employment_timeline WHERE user_id = :u AND "
                                         "position_code = 'PS13'"), {"u": b})).scalar_one()
            assert end == date(2026, 1, 5)
    finally:
        engine._PEOPLE_CACHE = (0, [])
        async with AsyncSessionLocal() as db:
            await db.execute(text("DELETE FROM employment_timeline WHERE user_id IN (:a, :b)"), {"a": a, "b": b})
            await db.execute(text("UPDATE accounts SET firstname = 'Py', lastname = initcap(split_part(username, '.', 2)), "
                                  "position_code = NULL, department_code = NULL, is_public_visible = false "
                                  "WHERE user_id IN (:a, :b)"), {"a": a, "b": b})
            await db.commit()


async def test_newsletter_month_only_and_patch(client, users):
    """GUIDE-029: the month picker sends YYYY-MM (create and edit)."""
    from app.db.engines import ApexSession
    h = H(await login(client, "admin"))
    pdf = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n"
    r = await client.post("/api/v1/content/newsletters", headers=h, files={"pdf": ("x.pdf", pdf, "application/pdf")},
                          data={"slug": "pytest24-nl", "title_en": "Pytest newsletter", "publication_month": "2019-03"})
    try:
        assert r.status_code == 201, r.text
        nid = r.json()["newsletter_id"]
        assert r.json()["publication_month"].startswith("2019-03-01")
        p = await client.patch(f"/api/v1/content/newsletters/{nid}", headers=h, json={"publication_month": "2019-04"})
        assert p.status_code == 200 and p.json()["publication_month"].startswith("2019-04-01")
        bad = await client.post("/api/v1/content/newsletters", headers=h, files={"pdf": ("x.pdf", pdf, "application/pdf")},
                                data={"slug": "pytest24-nl2", "title_en": "x", "publication_month": "March"})
        assert bad.status_code == 400 and "2026-11" in bad.json()["detail"]
    finally:
        async with ApexSession() as db:
            await db.execute(text("DELETE FROM newsletters WHERE slug LIKE 'pytest24-nl%'"))
            await db.commit()


async def test_date_tbc_goes_off_with_real_dates_and_never_on_past_events(client, users, evs):
    """GUIDE-029: "date to be confirmed" switches off when new dates are saved, and never shows on a past event."""
    from app.db.engines import ApexSession
    h = H(await login(client, "admin"))
    async with ApexSession() as db:
        await db.execute(text("UPDATE events SET date_tbc = true WHERE event_id = :i"), {"i": evs["pub"]})
        await db.commit()
    pub = (await client.get("/api/v1/public/events/pytest24-gbf")).json()
    assert pub["date_tbc"] is True                                   # still to come: the month only
    d = (await client.get(f"/api/v1/content/events/{evs['pub']}", headers=h)).json()
    r = await client.patch(f"/api/v1/content/events/{evs['pub']}", headers=h,
                           json={"date_tbc": True, "starts_at": "2027-02-11T09:00:00+02:00", "title_en": d["title_en"]})
    assert r.status_code == 200 and r.json()["date_tbc"] is False   # new date typed, box not touched → off
    r = await client.patch(f"/api/v1/content/events/{evs['pub']}", headers=h, json={"date_tbc": True})
    assert r.json()["date_tbc"] is True                             # ticked on purpose → kept
    async with ApexSession() as db:
        await db.execute(text("UPDATE events SET starts_at = now() - interval '40 days', ends_at = now() - interval '39 days',"
                              " metadata = '{\"placeholder\": true}' WHERE event_id = :i"), {"i": evs["pub"]})
        await db.commit()
    pub = (await client.get("/api/v1/public/events/pytest24-gbf")).json()
    assert pub["date_tbc"] is False and pub["placeholder"] is False  # over: dates known


async def test_feedback_open_for_forums_like_nbf(client, users, evs):
    """GUIDE-030: feedback (and its QR) works for every event type, not only expos."""
    from app.db.engines import ApexSession
    r = await client.post("/api/v1/public/expo-feedback/pytest24-gbf", json={"message": "Great sessions on exports", "rating": 5})
    try:
        assert r.status_code == 201, r.text
        assert (await client.post("/api/v1/public/expo-feedback/pytest24-draft", json={"message": "draft event"})).status_code == 404
    finally:
        async with ApexSession() as db:
            await db.execute(text("DELETE FROM expo_feedback WHERE event_id = :e"), {"e": evs["pub"]})
            await db.commit()
