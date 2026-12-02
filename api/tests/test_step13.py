"""Step 13 (GUIDE-023): menu rollout by the super admin, SMS mode, the private and never-slow local AI."""
import asyncio

import httpx
from sqlalchemy import text

from app.core.config import settings
from app.db.engines import AccountsSession
from app.modules.assistant import engine
from tests.conftest import login


def H(t):
    return {"Authorization": f"Bearer {t}"}


async def _menu_keys(client, h):
    d = (await client.get("/api/v1/me/menu", headers=h)).json()
    return {i["key"] for g in d["groups"] for i in g["items"]}, set(d["preview"])


async def test_super_admin_shows_hides_by_department(client, users):
    admin, staff = H(await login(client, "admin")), H(await login(client, "staff"))
    key = "work.reports"     # a page every staff member has
    async with AccountsSession() as s:
        dept = (await s.execute(text("SELECT department_code FROM accounts WHERE username = 'pytest.staff'"))).scalar()
        other = (await s.execute(text("SELECT department_code FROM departments WHERE department_code IS DISTINCT FROM :d LIMIT 1"),
                                 {"d": dept})).scalar()
    try:
        assert (await client.get("/api/v1/admin/access/rollout", headers=staff)).status_code == 403
        assert (await client.put(f"/api/v1/admin/access/rollout/{key}", headers=staff, json={"who": "hidden"})).status_code == 403
        d = (await client.get("/api/v1/admin/access/rollout", headers=admin)).json()
        assert d["departments"] and any(i["key"] == key and i["who"] == "everyone" for i in d["items"])
        assert not any(i["key"] == "system.rollout" for i in d["items"])

        r = await client.put(f"/api/v1/admin/access/rollout/{key}", headers=admin, json={"who": "hidden"})
        assert r.status_code == 200 and r.json()["who"] == "hidden", r.text
        keys, preview = await _menu_keys(client, staff)
        assert key not in keys and "/dashboard/work/reports" in preview
        assert key in (await _menu_keys(client, admin))[0]          # super admin still sees it

        if other:
            r = await client.put(f"/api/v1/admin/access/rollout/{key}", headers=admin, json={"who": "departments", "departments": [other]})
            assert r.status_code == 200 and r.json()["who"] == "departments"
            assert key not in (await _menu_keys(client, staff))[0]   # not their department
        if dept:
            r = await client.put(f"/api/v1/admin/access/rollout/{key}", headers=admin, json={"who": "departments", "departments": [dept]})
            assert r.status_code == 200 and key in (await _menu_keys(client, staff))[0]
        assert (await client.put(f"/api/v1/admin/access/rollout/{key}", headers=admin,
                                 json={"who": "departments", "departments": []})).status_code == 422
        r = await client.put(f"/api/v1/admin/access/rollout/{key}", headers=admin, json={"who": "everyone"})
        assert r.status_code == 200 and key in (await _menu_keys(client, staff))[0]
    finally:
        async with AccountsSession() as s:
            await s.execute(text("DELETE FROM menu_rollout WHERE menu_key = :k"), {"k": key})
            await s.execute(text("DELETE FROM access_changes WHERE old_value = 'rollout' AND new_value = :k"), {"k": key})
            await s.commit()


async def test_sms_status_says_when_nothing_leaves(client, users):
    h = H(await login(client, "admin"))
    r = await client.get("/api/v1/admin/sms-status", headers=h)
    assert r.status_code == 200
    d = r.json()
    assert set(d) >= {"provider", "live", "note"} and "password" not in str(d).lower()
    if settings.SMS_PROVIDER != "intouch":
        assert d["live"] is False


async def test_local_ai_is_private_fast_and_cached(monkeypatch):
    calls = []

    async def handler(request: httpx.Request):
        calls.append(str(request.url))
        return httpx.Response(200, json={"message": {"content": "PSF is in Gikondo."}})

    monkeypatch.setattr(settings, "AI_PROVIDER", "ollama")
    monkeypatch.setattr(engine, "_transport", httpx.MockTransport(handler))
    monkeypatch.setattr(engine, "_LLM_PAUSED_UNTIL", 0.0)
    engine._LLM_CACHE.clear()

    monkeypatch.setattr(settings, "AI_ENGINE_URL", "https://some-cloud.example.com")     # not this server: refused
    assert await engine._local_llm("where is psf", "en", ["ctx"]) is None and not calls

    monkeypatch.setattr(settings, "AI_ENGINE_URL", "")
    a = await engine._local_llm("where is psf", "en", ["PSF office: Gikondo"])
    assert a and a.source == "local-ai" and calls[0].startswith("http://127.0.0.1:11434/")
    assert await engine._local_llm("Where is PSF?", "en", ["x"]) and len(calls) == 1          # cache

    async with engine._LLM_LOCK:                                                              # busy → skipped at once
        assert await engine._local_llm("another question", "en", ["x"]) is None

    async def slow(request):
        raise httpx.ReadTimeout("slow")
    monkeypatch.setattr(engine, "_transport", httpx.MockTransport(slow))
    assert await engine._local_llm("third question", "en", ["x"]) is None
    assert engine._LLM_PAUSED_UNTIL > 0                                                       # paused after a timeout
    engine._LLM_CACHE.clear()
    await asyncio.sleep(0)
