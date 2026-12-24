"""Step 27 (GUIDE-031-Fix2): one "is it over?" rule, expo survey, line-up photos, highlights (reels)."""
import shutil
import subprocess
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import delete, text

from tests.conftest import login


def H(t):
    return {"Authorization": f"Bearer {t}"}


async def _mk(slug, starts, ends, meta=None, etype="exhibition"):
    from app.db.engines import ApexSession
    from app.models import Event
    now = datetime.now(timezone.utc)
    async with ApexSession() as db:
        await db.execute(delete(Event).where(Event.slug == slug))
        e = Event(slug=slug, title_en=slug.title(), event_type=etype, status="published", starts_at=starts, ends_at=ends,
                  published_at=now, is_publicly_visible=True, extra_metadata=meta or {}, created_at=now, updated_at=now,
                  author_user_id=1)
        db.add(e)
        await db.commit()
        return e.event_id


@pytest.fixture
async def events27(client):
    now = datetime.now(timezone.utc)
    ids = {
        # started 8 days ago, NO end date, but its programme runs 5 more days: still on
        "py27-beach": await _mk("py27-beach", now - timedelta(days=8), None,
                                {"programme": [{"date": (now + timedelta(days=5)).strftime("%Y-%m-%d"), "title": "Closing night"},
                                               {"date": "2026-02-31", "title": "bad date is ignored"}]}),
        # one-day event that started an hour ago (no end date): on until the end of its day
        "py27-today": await _mk("py27-today", now - timedelta(minutes=1), None),   # no end date: on until the end of the day
        "py27-nbf": await _mk("py27-nbf", now - timedelta(hours=2), now + timedelta(hours=3), etype="forum"),
    }
    yield ids
    from app.db.engines import ApexSession
    from app.models import Event
    async with ApexSession() as db:
        await db.execute(text("DELETE FROM expo_feedback WHERE event_id = ANY(:i)"), {"i": list(ids.values())})
        await db.execute(delete(Event).where(Event.slug.in_(list(ids))))
        await db.commit()


async def test_running_expo_is_not_ended(client, events27):
    r = (await client.get("/api/v1/public/events/py27-beach/registration")).json()
    assert r["closed_reason"] != "This event has ended."
    on = (await client.get("/api/v1/public/events?status=ongoing&limit=50")).json()["items"]
    slugs = {e["slug"] for e in on}
    assert {"py27-beach", "py27-today"} <= slugs
    beach = next(e for e in on if e["slug"] == "py27-beach")
    assert datetime.fromisoformat(beach["effective_end"]) > datetime.now(timezone.utc) + timedelta(days=4)
    past = (await client.get("/api/v1/public/events?status=past&limit=50")).json()["items"]
    assert "py27-beach" not in {e["slug"] for e in past}


async def test_end_before_start_refused(client, users, events27):
    h = H(await login(client, "admin"))
    r = await client.patch(f"/api/v1/content/events/{events27['py27-today']}", headers=h,
                           json={"ends_at": "2025-01-03T00:00:00+02:00"})
    assert r.status_code == 422 and "is before Starts" in r.text


async def test_expo_survey_and_short_form(client, users, events27):
    from app.api.v1 import expo_feedback
    expo_feedback._HITS.clear()          # other tests also send feedback (5 per address per hour)
    h = H(await login(client, "admin"))
    form = {"business": True, "membership": True, "sms_thanks": False,
            "extra": [{"q": "Will you come back next year?", "q_fr": "Reviendrez-vous ?", "type": "yesno"}, {"q": " "}]}
    r = await client.patch(f"/api/v1/content/events/{events27['py27-beach']}", headers=h, json={"feedback_form": form})
    assert r.status_code == 200 and len(r.json()["feedback_form"]["extra"]) == 1
    pub = (await client.get("/api/v1/public/events/py27-beach")).json()
    assert pub["feedback_form"]["extra"][0]["id"] == "q1"
    body = {"message": "Great stands this year", "rating": 4, "role": "exhibitor", "lang": "fr", "improve": "More shade",
            "biz_return": "partly", "biz_gaps": ["more_visitors", "promotion"], "biz_gains": ["contacts"],
            "psf_member": "yes", "member_category": "ordinary", "join_interest": True, "extra": {"q1": "yes", "q9": "x"}}
    r = await client.post("/api/v1/public/expo-feedback/py27-beach", json=body)
    assert r.status_code == 201 and r.json()["message"].startswith("Merci")
    # a visitor's business answers are dropped; a forum keeps the short form
    await client.post("/api/v1/public/expo-feedback/py27-beach", json={"message": "Nice music", "role": "visitor", "biz_return": "yes"})
    await client.post("/api/v1/public/expo-feedback/py27-nbf", json={"message": "Good panel", "improve": "x", "psf_member": "no"})
    lst = (await client.get(f"/api/v1/admin/expo-feedback?event_id={events27['py27-beach']}", headers=h)).json()["items"]
    ex = next(i for i in lst if i["role"] == "exhibitor")
    assert ex["biz_return"] == "partly" and ex["biz_gaps"] == ["more_visitors", "promotion"]
    assert ex["member_category"] == "ordinary" and ex["join_interest"] is None   # members are not asked to join
    assert ex["extra_answers"] == {"q1": "yes"} and ex["lang"] == "fr"
    vis = next(i for i in lst if i["role"] == "visitor")
    assert vis["biz_return"] is None
    nbf = (await client.get(f"/api/v1/admin/expo-feedback?event_id={events27['py27-nbf']}", headers=h)).json()["items"][0]
    assert nbf["improve"] is None and nbf["psf_member"] is None
    bad = await client.post("/api/v1/public/expo-feedback/py27-beach", json={"message": "hello there", "biz_gaps": ["money"]})
    assert bad.status_code == 422


async def test_lineup_photo_and_link_kept_clean(client, users, events27):
    h = H(await login(client, "admin"))
    items = [{"date": "2026-12-28", "title": "Bruce Melodie", "image": "/uploads/events/1/lineup/a1.webp", "link": "https://instagram.com/x"},
             {"date": "2026-12-29", "title": "Bad", "image": "../../etc/passwd", "link": "javascript:alert(1)"}]
    r = await client.patch(f"/api/v1/content/events/{events27['py27-beach']}", headers=h, json={"programme": items})
    p = r.json()["programme"]
    assert p[0]["image"].endswith("a1.webp") and p[0]["link"].startswith("https://")
    assert "image" not in p[1] and "link" not in p[1]


async def test_highlights_social_and_publish(client, users):
    h = H(await login(client, "admin"))
    bad = await client.post("/api/v1/content/highlights", headers=h,
                            json={"platform": "tiktok", "source_url": "https://evil.example/x", "title_en": "Hi"})
    assert bad.status_code == 422
    r = await client.post("/api/v1/content/highlights", headers=h,
                          json={"platform": "tiktok", "source_url": "https://www.tiktok.com/@psf/video/1", "title_en": "Expo challenge"})
    assert r.status_code == 201
    hid = r.json()["highlight_id"]
    before = (await client.get("/api/v1/content/highlights/socials", headers=h)).json()
    try:
        assert not any(i["highlight_id"] == hid for i in (await client.get("/api/v1/public/highlights")).json()["items"])
        assert (await client.patch(f"/api/v1/content/highlights/{hid}", headers=h, json={"status": "published", "is_trending": True})).status_code == 200
        items = (await client.get("/api/v1/public/highlights")).json()["items"]
        assert items[0]["highlight_id"] == hid
        s = await client.put("/api/v1/content/highlights/socials", headers=h, json={"tiktok": "https://www.tiktok.com/@psf_rwanda",
                                                                                     "whatsapp": "https://whatsapp.com/channel/abc"})
        assert s.status_code == 200
        assert (await client.put("/api/v1/content/highlights/socials", headers=h, json={"tiktok": "https://evil.com"})).status_code == 422
        pub = (await client.get("/api/v1/public/highlights/socials")).json()
        assert pub["whatsapp"].startswith("https://whatsapp.com") and "facebook" not in pub
        staff = H(await login(client, "staff"))
        assert (await client.post("/api/v1/content/highlights", headers=staff, json={"platform": "x", "source_url": "https://x.com/a", "title_en": "No"})).status_code == 403
    finally:
        await client.delete(f"/api/v1/content/highlights/{hid}", headers=h)
        await client.put("/api/v1/content/highlights/socials", headers=h, json=before)   # leave the real links as they were


@pytest.mark.skipif(shutil.which("ffmpeg") is None, reason="ffmpeg not installed")
async def test_highlight_video_upload_is_processed(client, users, tmp_path):
    h = H(await login(client, "admin"))
    src = tmp_path / "clip.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc2=size=480x854:rate=25", "-t", "2",
                    "-c:v", "libx264", "-preset", "ultrafast", str(src)], check=True)
    with open(src, "rb") as f:
        r = await client.post("/api/v1/content/highlights/upload", headers=h, data={"title_en": "Opening day", "look": "bw"},
                              files={"file": ("clip.mp4", f, "video/mp4")})
    assert r.status_code == 202, r.text
    hid = r.json()["highlight_id"]
    try:
        from app.api.v1 import highlights as hl
        async with hl._ONE:      # wait for the background job
            pass
        for _ in range(60):
            items = (await client.get("/api/v1/content/highlights", headers=h)).json()["items"]
            it = next(i for i in items if i["highlight_id"] == hid)
            if it["processing"] != "processing":
                break
            import asyncio
            await asyncio.sleep(0.5)
        assert it["processing"] == "ready", it
        assert it["video_path"].endswith(".mp4") and it["poster_path"].endswith(".webp")
        assert (await client.patch(f"/api/v1/content/highlights/{hid}", headers=h, json={"status": "published"})).status_code == 200
        bad = await client.post("/api/v1/content/highlights/upload", headers=h, data={"title_en": "Not a video"},
                                files={"file": ("x.mp4", b"0" * 20000, "video/mp4")})
        assert bad.status_code == 422
    finally:
        await client.delete(f"/api/v1/content/highlights/{hid}", headers=h)


async def test_highlight_poster_with_link(client, users):
    """GUIDE-031-Fix3: a portrait picture with a "Learn more" link; //host links are refused."""
    import io
    from PIL import Image
    h = H(await login(client, "admin"))
    buf = io.BytesIO()
    Image.new("RGB", (1080, 1920), (6, 78, 59)).save(buf, "PNG")

    def up(link):
        buf.seek(0)
        return client.post("/api/v1/content/highlights/poster-upload", headers=h,
                           data={"title_en": "Quitus Fiscal now online", "link_url": link}, files={"file": ("p.png", buf, "image/png")})
    assert (await up("//evil.com/x")).status_code == 422
    r = await up("/services/recommendation#apply-online")
    assert r.status_code == 201, r.text
    hid = r.json()["highlight_id"]
    try:
        assert (await client.patch(f"/api/v1/content/highlights/{hid}", headers=h, json={"status": "published"})).status_code == 200
        it = next(i for i in (await client.get("/api/v1/public/highlights")).json()["items"] if i["highlight_id"] == hid)
        assert it["kind"] == "poster" and it["link_url"].startswith("/services/") and it["poster_path"]
        assert (await client.patch(f"/api/v1/content/highlights/{hid}", headers=h, json={"link_url": "javascript:x"})).status_code == 422
    finally:
        await client.delete(f"/api/v1/content/highlights/{hid}", headers=h)
