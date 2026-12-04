"""Step 16 (GUIDE-026): no reuse of "no answer yet" replies, cluster pages, exhibition feedback."""
from sqlalchemy import text

from app.db.engines import AccountsSession, ApexSession
from app.modules.assistant import engine
from tests.conftest import login


def H(t):
    return {"Authorization": f"Bearer {t}"}


async def test_fallback_reply_is_never_reused(client, users):
    from app.modules.assistant.knowledge import FALLBACK
    async with ApexSession() as s:
        await s.execute(text("INSERT INTO ai_inquiries (question, language, answer, is_reusable, status, answered_at) "
                             "VALUES ('Where is PSF HQ please?', 'en', :a, true, 'answered', now())"), {"a": FALLBACK["en"]})
        await s.commit()
    try:
        assert engine._is_fallback(FALLBACK["en"]) and engine._is_fallback("") and not engine._is_fallback("Gikondo")
        r = await client.post("/api/v1/public/ai/inquiry", json={"question": "Where is PSF HQ?", "language": "en"})
        assert "Gikondo" in r.json()["answer"]
    finally:
        async with ApexSession() as s:
            await s.execute(text("DELETE FROM ai_inquiries WHERE question LIKE 'Where is PSF HQ%'"))
            await s.commit()


async def test_cluster_pages_edit_only_and_leaders(client, users):
    h = H(await login(client, "admin"))
    assert (await client.get("/api/v1/content/cluster-pages", headers=H(await login(client, "staff")))).status_code == 403
    rows = (await client.get("/api/v1/content/cluster-pages", headers=h)).json()
    assert len(rows) == 5 and {r["slug"] for r in rows} >= {"industry", "trade", "agriculture", "service", "specialized"}
    cid = next(r["cluster_id"] for r in rows if r["slug"] == "industry")
    d = (await client.get(f"/api/v1/content/cluster-pages/{cid}", headers=h)).json()
    keep = {k: d[k] for k in ("tagline_en", "description_en", "content_en")}
    try:
        r = await client.put(f"/api/v1/content/cluster-pages/{cid}", headers=h, json={**keep, "website_url": "ftp://x"})
        assert r.status_code == 422
        r = await client.put(f"/api/v1/content/cluster-pages/{cid}", headers=h, json={
            **keep, "website_url": "https://industry.example.rw", "show_more_info": True,
            "more_info_url": "https://industry.example.rw/plan.pdf", "more_info_label": "Strategic plan"})
        assert r.status_code == 200
        x = (await client.get("/api/v1/public/cluster-extras/industry")).json()
        assert x["website_url"] == "https://industry.example.rw" and x["more_info_label"] == "Strategic plan"
        bad = await client.post(f"/api/v1/content/cluster-pages/{cid}/past-leaders", headers=h,
                                json={"name": "Pytest Former", "term_start": "2020-01-01", "term_end": "2019-01-01"})
        assert bad.status_code == 422
        r = await client.post(f"/api/v1/content/cluster-pages/{cid}/past-leaders", headers=h,
                              json={"name": "Pytest Former Head", "title": "Head of Industry Cluster",
                                    "term_start": "2019-03-01", "term_end": "2023-06-30"})
        assert r.status_code == 201
        lid = next(l["leader_id"] for l in r.json()["leaders"] if l["name"] == "Pytest Former Head")
        x = (await client.get("/api/v1/public/cluster-extras/industry")).json()
        p = next(p for p in x["past"] if p["name"] == "Pytest Former Head")
        assert p["duration"] == "4 yrs 3 mos"
        assert (await client.delete(f"/api/v1/content/cluster-pages/{cid}/past-leaders/{lid}", headers=h)).status_code == 200
    finally:
        async with ApexSession() as s:
            await s.execute(text("DELETE FROM cluster_leaders WHERE staff_name_cached LIKE 'Pytest%'"))
            await s.execute(text("UPDATE clusters SET metadata = metadata - 'website_url' - 'show_more_info' - 'more_info_url' "
                                 "- 'more_info_label' WHERE cluster_id = :c"), {"c": cid})
            await s.commit()


async def test_head_follows_the_staff_position(client, users):
    async with AccountsSession() as s:
        pos = (await s.execute(text("SELECT position_code FROM positions WHERE lower(position_name) LIKE 'head%industr%cluster%' LIMIT 1"))).scalar()
    if not pos:
        return
    h = H(await login(client, "admin"))
    async with AccountsSession() as s:
        old = (await s.execute(text("SELECT position_code FROM accounts WHERE user_id = :u"), {"u": users["staff"]})).scalar()
        holders = (await s.execute(text("SELECT user_id FROM accounts WHERE position_code = :p AND status='active'"), {"p": pos})).scalars().all()
        await s.execute(text("UPDATE accounts SET position_code = NULL WHERE user_id = ANY(:ids)"), {"ids": list(holders)})
        await s.execute(text("UPDATE accounts SET position_code = :p WHERE user_id = :u"), {"p": pos, "u": users["staff"]})
        await s.commit()
    try:
        rows = (await client.get("/api/v1/content/cluster-pages", headers=h)).json()
        ind = next(r for r in rows if r["slug"] == "industry")
        assert ind["head"] and ind["head"]["staff_user_id"] == users["staff"]
        x = (await client.get("/api/v1/public/cluster-extras/industry")).json()
        assert x["head"]["since"] and "@" not in str(x)
    finally:
        async with AccountsSession() as s:
            await s.execute(text("UPDATE accounts SET position_code = :o WHERE user_id = :u"), {"o": old, "u": users["staff"]})
            await s.execute(text("UPDATE accounts SET position_code = :p WHERE user_id = ANY(:ids)"), {"p": pos, "ids": list(holders)})
            await s.commit()
        async with ApexSession() as s:
            await s.execute(text("DELETE FROM cluster_leaders WHERE staff_user_id = :u"), {"u": users["staff"]})
            await s.execute(text("UPDATE cluster_leaders SET is_current = true, term_end = NULL WHERE leader_id = ("
                                 "SELECT leader_id FROM cluster_leaders WHERE cluster_id = (SELECT cluster_id FROM clusters WHERE slug='industry') "
                                 "ORDER BY updated_at DESC LIMIT 1) AND NOT EXISTS (SELECT 1 FROM cluster_leaders WHERE is_current "
                                 "AND cluster_id = (SELECT cluster_id FROM clusters WHERE slug='industry'))"))
            await s.commit()


async def test_expo_feedback_open_window_tabs_and_status(client, users):
    async with ApexSession() as s:
        open_id = (await s.execute(text(
            "INSERT INTO events (slug, title_en, starts_at, ends_at, status, event_type, is_publicly_visible, published_at, author_user_id) "
            "VALUES ('pytest-expo-open', 'Pytest Expo', now() + interval '10 days', now() + interval '14 days', 'published', "
            "'exhibition', true, now(), 1) RETURNING event_id"))).scalar()
        await s.execute(text(
            "INSERT INTO events (slug, title_en, starts_at, ends_at, status, event_type, is_publicly_visible, published_at, author_user_id) "
            "VALUES ('pytest-expo-old', 'Old Expo', now() - interval '90 days', now() - interval '85 days', 'published', "
            "'exhibition', true, now(), 1)"))
        await s.commit()
    try:
        ok = await client.post("/api/v1/public/expo-feedback/pytest-expo-open",
                               json={"kind": "idea", "message": "More shade near the food court please", "email": "v@example.com"})
        assert ok.status_code == 201, ok.text
        assert (await client.post("/api/v1/public/expo-feedback/pytest-expo-old", json={"message": "too late now"})).status_code == 404
        assert (await client.post("/api/v1/public/expo-feedback/pytest-expo-open", json={"message": "hi"})).status_code == 422
        trap = await client.post("/api/v1/public/expo-feedback/pytest-expo-open", json={"message": "buy cheap stuff", "website": "x"})
        assert trap.status_code == 201
        h = H(await login(client, "admin"))
        assert (await client.get("/api/v1/admin/expo-feedback/expos")).status_code == 401
        tabs = (await client.get("/api/v1/admin/expo-feedback/expos", headers=h)).json()
        t = next(x for x in tabs if x["event_id"] == open_id)
        assert t["total"] == 1 and t["new"] == 1 and t["open"] is True
        lst = (await client.get(f"/api/v1/admin/expo-feedback?event_id={open_id}&status=new", headers=h)).json()
        fid = lst["items"][0]["feedback_id"]
        assert lst["total"] == 1 and lst["items"][0]["message"].startswith("More shade")
        assert (await client.patch(f"/api/v1/admin/expo-feedback/{fid}", headers=h, json={"status": "done", "staff_note": "Tents ordered"})).status_code == 200
        assert (await client.get(f"/api/v1/admin/expo-feedback?event_id={open_id}&status=new", headers=h)).json()["total"] == 0
    finally:
        async with ApexSession() as s:
            await s.execute(text("DELETE FROM events WHERE slug IN ('pytest-expo-open', 'pytest-expo-old')"))
            await s.commit()


def test_menu_has_exhibition_feedback():
    from app.modules.access.menu import REGISTRY
    keys = {i.key for g in REGISTRY for i in g.items}
    assert "engage.expo_feedback" in keys and "content.clusters" in keys


async def test_backups_listed_downloaded_and_cleaned_only_on_confirm(client, users, tmp_path, monkeypatch):
    """GUIDE-026U: weekly sets kept until the super admin confirms; only R01 sees them."""
    from app.core.config import settings
    w = tmp_path / "weekly"
    w.mkdir()
    stamps = [f"2026110{d}-030000" for d in range(1, 8)]              # 7 weekly sets
    for st in stamps:
        for part in ("psf_accounts", "psf_apex"):
            (w / f"{part}-{st}.sql.gz").write_bytes(b"x" * 10)
        (w / f"uploads-{st}.tar.gz").write_bytes(b"y" * 5)
    (tmp_path / "daily").mkdir()
    (tmp_path / "daily" / "psf_accounts-20261108-023000.sql.gz").write_bytes(b"z")
    monkeypatch.setattr(settings, "BACKUP_DIR", str(tmp_path))
    staff = H(await login(client, "staff"))
    assert (await client.get("/api/v1/admin/backups", headers=staff)).status_code == 403
    h = H(await login(client, "admin"))
    d = (await client.get("/api/v1/admin/backups", headers=h)).json()
    assert d["weekly_count"] == 7 and len(d["excess"]) == 2 and d["sets"][0]["kind"] in ("weekly", "daily")
    assert {e["stamp"] for e in d["excess"]} == set(stamps[:2])
    r = await client.get("/api/v1/admin/backups/download", params={"name": f"weekly/psf_apex-{stamps[-1]}.sql.gz"}, headers=h)
    assert r.status_code == 200 and r.content == b"x" * 10
    assert (await client.get("/api/v1/admin/backups/download", params={"name": "weekly/../../etc/passwd"}, headers=h)).status_code == 400
    assert (await client.post("/api/v1/admin/backups/cleanup", json={}, headers=h)).status_code == 400
    r = (await client.post("/api/v1/admin/backups/cleanup", json={"confirm": True}, headers=h)).json()
    assert len(r["deleted"]) == 6 and not r["failed"]
    d = (await client.get("/api/v1/admin/backups", headers=h)).json()
    assert d["weekly_count"] == 5 and d["excess"] == []
    assert (tmp_path / "daily" / "psf_accounts-20261108-023000.sql.gz").exists()
