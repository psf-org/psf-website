"""Step 15 (GUIDE-025): e-mail rules per tier, "who is" answers from the public list only, gallery covers, test SMS."""
import httpx
from sqlalchemy import text

from app.db.engines import ApexSession
from app.modules.assistant import engine
from app.modules.notify import sms as sms_mod
from tests.conftest import login


def H(t):
    return {"Authorization": f"Bearer {t}"}


async def test_email_modes_follow_the_tier(client):
    d = (await client.get("/api/v1/public/leadership")).json()
    assert d["secretariat_email"] == "secretariat@psf.org.rw"
    for p in d["board"]:
        assert p["email_mode"] == "secretariat" and p["socials"]["office_email"] is None
    for t in d["management"]["tiers"]:
        for p in t["people"]:
            assert p["socials"]["office_email"] is None
            if t["key"] in ("ceo", "deputy", "executive"):
                assert p["email_mode"] == "secretariat"
            else:
                assert p["email_mode"] in ("request", "none") and p["contact_email"] is None
    for g in d["staff"]["groups"]:
        for sg in g["subgroups"]:
            for p in sg["people"]:
                if not p["is_leader"]:
                    assert p["email_mode"] in ("show", "request", "none")


async def test_who_is_uses_public_people_only(client):
    engine._PEOPLE_CACHE = (0.0, [])
    people = await engine._public_people()
    if not people:
        return
    p = people[0]
    a = await engine.answer(None, f"Who is {p['name']}?")
    assert a.source == "people" and p["name"] in a.text and f"/leadership/{p['username']}" in str(a.links)
    assert "@" not in a.text                                      # never an e-mail
    first = p["name"].split()[0]
    a2 = await engine.answer(None, f"who is {first}, and Zzyzx Qwertyuiop?")
    assert a2.source == "people" and "Zzyzx Qwertyuiop" in a2.text and "not on PSF's public" in a2.text
    # a person who is NOT on the public list is never described
    from app.db.engines import AccountsSession
    async with AccountsSession() as s:
        hidden = (await s.execute(text(
            "SELECT firstname || ' ' || lastname FROM accounts WHERE status='active' AND is_public_visible = false "
            "AND firstname <> '' LIMIT 1"))).scalar()
    if hidden and not any(hidden.lower() == x["name"].lower() for x in people):
        a3 = await engine._who_is(f"Who is {hidden}?", "en")
        assert a3 is None or hidden not in a3.text.split("”")[0] or "not on PSF's public" in a3.text


async def test_gallery_cover_falls_back_to_first_photo(client, users):
    h = H(await login(client, "admin"))
    async with ApexSession() as s:
        gid = (await s.execute(text(
            "INSERT INTO galleries (slug, title_en, status, author_user_id, is_public_visible, published_at) "
            "VALUES ('pytest-gallery', 'Pytest gallery', 'published', 1, true, now()) RETURNING gallery_id"))).scalar()
        i1 = (await s.execute(text("INSERT INTO gallery_items (gallery_id, image_path, display_order) "
                                   "VALUES (:g, '/uploads/galleries/x/a.webp', 0) RETURNING item_id"), {"g": gid})).scalar()
        i2 = (await s.execute(text("INSERT INTO gallery_items (gallery_id, image_path, display_order) "
                                   "VALUES (:g, '/uploads/galleries/x/b.webp', 1) RETURNING item_id"), {"g": gid})).scalar()
        await s.commit()
    try:
        c = (await client.get("/api/v1/public/gallery-covers")).json()
        assert c["pytest-gallery"].endswith("/a.webp")
        r = await client.put(f"/api/v1/content/galleries/{gid}/cover", json={"item_id": i2}, headers=h)
        assert r.status_code == 200 and r.json()["cover_image_path"].endswith("/b.webp")
        assert (await client.get("/api/v1/public/gallery-covers")).json()["pytest-gallery"].endswith("/b.webp")
        assert (await client.put(f"/api/v1/content/galleries/{gid}/cover", json={"item_id": i1 + 999999}, headers=h)).status_code == 404
        assert (await client.put(f"/api/v1/content/galleries/{gid}/cover", json={"item_id": i1})).status_code == 401
        r = await client.put(f"/api/v1/content/galleries/{gid}/cover", json={"item_id": None}, headers=h)
        assert r.json()["cover_image_path"] is None
    finally:
        async with ApexSession() as s:
            await s.execute(text("DELETE FROM galleries WHERE slug = 'pytest-gallery'"))
            await s.commit()


async def test_test_sms_goes_through_intouch_even_in_log_mode(client, users, monkeypatch):
    from app.core.config import settings
    seen = {}

    async def handler(request: httpx.Request):
        seen["url"] = str(request.url)
        return httpx.Response(200, json={"success": True, "details": [{"status": "Q"}]})

    monkeypatch.setattr(settings, "SMS_PROVIDER", "log")
    monkeypatch.setattr(settings, "INTOUCH_SMS_USERNAME", settings.INTOUCH_SMS_USERNAME or "u")
    monkeypatch.setattr(settings, "INTOUCH_SMS_PASSWORD", settings.INTOUCH_SMS_PASSWORD or "p")
    sms_mod.set_sms_provider(sms_mod.IntouchProvider(transport=httpx.MockTransport(handler)))
    try:
        h = H(await login(client, "admin"))
        assert (await client.post("/api/v1/admin/sms-status/test", json={"phone": "0784557411"})).status_code == 401
        assert (await client.post("/api/v1/admin/sms-status/test", json={"phone": "12345678901"}, headers=h)).status_code == 422
        r = await client.post("/api/v1/admin/sms-status/test", json={"phone": "0784557411", "message": "PSF test"}, headers=h)
        assert r.status_code == 200 and r.json()["ok"] is True and r.json()["status"] == "Q" and "url" in seen
        st = (await client.get("/api/v1/admin/sms-status", headers=h)).json()
        assert st["live"] is False                                  # campaigns still follow SMS_PROVIDER
    finally:
        sms_mod.set_sms_provider(None)
