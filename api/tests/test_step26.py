"""Step 26 (GUIDE-031): event programme / line-up, education edit, event feedback rights, Regional Manager role."""
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import delete, text

from tests.conftest import login


def H(t):
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture
async def expo(client):
    from app.db.engines import ApexSession
    from app.models import Event
    now = datetime.now(timezone.utc)
    async with ApexSession() as db:
        await db.execute(delete(Event).where(Event.slug == "pytest26-expo"))
        e = Event(slug="pytest26-expo", title_en="Pytest 26 Expo", event_type="exhibition", status="published",
                  starts_at=now - timedelta(days=1), ends_at=now + timedelta(days=10), published_at=now,
                  is_publicly_visible=True, extra_metadata={}, created_at=now, updated_at=now, author_user_id=1)
        db.add(e)
        await db.commit()
        eid = e.event_id
    yield eid
    async with ApexSession() as db:
        await db.execute(text("DELETE FROM expo_feedback WHERE event_id = :e"), {"e": eid})
        await db.execute(delete(Event).where(Event.slug == "pytest26-expo"))
        await db.commit()


async def test_programme_saved_cleaned_sorted_and_public(client, users, expo):
    h = H(await login(client, "admin"))
    items = [
        {"date": "2026-12-25", "time": "19:00", "kind": "artist", "title": "Knowless", "description": "Closing night"},
        {"date": "2026-12-17", "time": "10:00", "kind": "opening", "title": "Official opening", "description": "Guest of honour"},
        {"date": "2026-12-18", "kind": "artist", "title": "Bruce Melodie"},
        {"date": "bad", "title": "dropped"},
        {"date": "2026-12-21", "time": "25:99", "kind": "weird", "title": "Kivumbi King"},
    ]
    r = await client.patch(f"/api/v1/content/events/{expo}", headers=h, json={"programme": items})
    assert r.status_code == 200, r.text
    prog = r.json()["programme"]
    assert [p["title"] for p in prog] == ["Official opening", "Bruce Melodie", "Kivumbi King", "Knowless"]
    assert prog[2]["time"] == "" and prog[2]["kind"] == "other"
    assert r.json()["programme_updated_at"]
    pub = (await client.get("/api/v1/public/events/pytest26-expo")).json()
    assert [p["title"] for p in pub["programme"]][0] == "Official opening"
    lst = (await client.get("/api/v1/public/events?status=ongoing&kind=exhibition&limit=50")).json()
    mine = [e for e in lst["items"] if e["slug"] == "pytest26-expo"]
    assert mine and len(mine[0]["programme"]) == 4
    # saving without "programme" keeps it
    r = await client.patch(f"/api/v1/content/events/{expo}", headers=h, json={"subtitle_en": "Now on"})
    assert len(r.json()["programme"]) == 4


async def test_education_can_be_edited(client, users):
    h = H(await login(client, "staff"))
    r = await client.post("/api/v1/people/me/education", headers=h, json={
        "level": "bachelor", "field_of_study": "Computer Science", "institution": "UoK", "start_year": 2019, "end_year": 2023})
    assert r.status_code == 201, r.text
    eid = r.json()["education_id"]
    r = await client.put(f"/api/v1/people/me/education/{eid}", headers=h, json={
        "level": "masters", "field_of_study": "Software Engineering", "institution": "University of Kigali",
        "start_year": 2024, "end_year": None, "status": "ongoing"})
    assert r.status_code == 200 and r.json()["level"] == "masters" and r.json()["status"] == "ongoing"
    assert (await client.put("/api/v1/people/me/education/999999999", headers=h, json={
        "level": "phd", "field_of_study": "Xx", "institution": "Yy"})).status_code == 404
    await client.delete(f"/api/v1/people/me/education/{eid}", headers=h)


async def test_event_feedback_only_with_the_privilege(client, users, expo):
    assert (await client.post("/api/v1/public/expo-feedback/pytest26-expo", json={"message": "Stands are well organised"})).status_code == 201
    admin = H(await login(client, "admin"))
    staff = H(await login(client, "staff"))
    assert (await client.get("/api/v1/admin/expo-feedback/expos", headers=admin)).status_code == 200
    assert (await client.get("/api/v1/admin/expo-feedback/expos", headers=staff)).status_code == 403
    from app.db.session import AsyncSessionLocal
    async with AsyncSessionLocal() as db:
        role = (await db.execute(text("SELECT role_name FROM roles WHERE role_code = 'R22'"))).scalar_one()
        has = (await db.execute(text("SELECT count(*) FROM role_privileges rp JOIN privileges p USING (privilege_id) "
                                     "WHERE rp.role_code = 'R22' AND p.privilege_name = 'event_feedback_view'"))).scalar_one()
    assert role == "regional_manager" and has == 1
