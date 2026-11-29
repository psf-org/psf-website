from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import delete

from app.services.event_series import next_estimate


def test_next_estimate_rolls_to_the_coming_year():
    now = datetime(2026, 11, 23, tzinfo=timezone.utc)
    assert next_estimate(datetime(2026, 7, 29, tzinfo=timezone.utc), now)["label"] == "July 2027"
    assert next_estimate(datetime(2025, 12, 4, tzinfo=timezone.utc), now)["label"] == "December 2026"
    assert next_estimate(None, now) is None


@pytest.fixture
async def events(client):
    from app.db.engines import ApexSession as ApexSessionLocal
    from app.models import Event
    now = datetime.now(timezone.utc)
    rows = [
        dict(slug="pytest-expo-now", title_en="Expo now", event_type="exhibition", series="eastern-expo",
             starts_at=now - timedelta(days=2), ends_at=now + timedelta(days=5)),
        dict(slug="pytest-expo-old", title_en="Expo old", event_type="exhibition", series="eastern-expo",
             starts_at=now - timedelta(days=400), ends_at=now - timedelta(days=380)),
        dict(slug="pytest-nbf", title_en="NBF", event_type="forum", series="nbf", date_tbc=False,
             organisers="Ministry of Trade and Industry and PSF", starts_at=now + timedelta(days=10)),
    ]

    async def setup():
        async with ApexSessionLocal() as db:
            await db.execute(delete(Event).where(Event.slug.like("pytest-%")))
            for r in rows:
                db.add(Event(status="published", is_publicly_visible=True, created_at=now, updated_at=now,
                             published_at=now, extra_metadata={}, author_user_id=1, **r))
            await db.commit()

    async def teardown():
        async with ApexSessionLocal() as db:
            await db.execute(delete(Event).where(Event.slug.like("pytest-%")))
            await db.commit()

    await setup()
    yield
    await teardown()


async def test_public_lists_by_kind_and_time(client, events):
    j = (await client.get("/api/v1/public/events", params={"kind": "exhibition", "status": "ongoing", "limit": 50})).json()
    assert "pytest-expo-now" in [e["slug"] for e in j["items"]]
    j = (await client.get("/api/v1/public/events", params={"kind": "exhibition", "status": "past", "limit": 1})).json()
    assert j["total"] >= 1 and j["pages"] >= 1
    j = (await client.get("/api/v1/public/events", params={"kind": "forum", "status": "upcoming", "limit": 50})).json()
    nbf = next(e for e in j["items"] if e["slug"] == "pytest-nbf")
    assert nbf["organisers"].startswith("Ministry") and nbf["series_name"] == "NBF"


async def test_series_page(client, events):
    j = (await client.get("/api/v1/public/event-series/eastern-expo")).json()
    assert j["series"]["name"] == "Eastern Province Expo"
    assert [e["slug"] for e in j["upcoming"]][:1] == ["pytest-expo-now"]
    assert j["next_estimate"] is None
    assert (await client.get("/api/v1/public/event-series/nope")).status_code == 404
    keys = [s["series_key"] for s in (await client.get("/api/v1/public/event-series", params={"kind": "exhibition"})).json()["items"]]
    assert keys[0] == "ritf-expo" and "eastern-expo" in keys
