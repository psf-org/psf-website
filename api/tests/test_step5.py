import secrets
from datetime import date

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from app.db.engines import AccountsSession, ApexSession
from app.modules.assistant.engine import _builtin
from tests.conftest import login


def H(t: str) -> dict:
    return {"Authorization": f"Bearer {t}"}


@pytest.fixture(scope="module")
async def tok(client, users):
    async with AccountsSession() as s:
        for t in ("work_reports", "work_entries"):
            await s.execute(text(f"DELETE FROM {t} WHERE user_id IN (SELECT user_id FROM accounts WHERE username LIKE 'pytest.%')"))
        await s.execute(text("DELETE FROM signing_keys WHERE user_id IN (SELECT user_id FROM accounts WHERE username LIKE 'pytest.%') "
                             "AND key_id NOT IN (SELECT key_id FROM document_signatures)"))
        await s.execute(text("UPDATE signing_keys SET revoked_at = now() WHERE revoked_at IS NULL AND user_id IN "
                             "(SELECT user_id FROM accounts WHERE username LIKE 'pytest.%')"))
        await s.execute(text("UPDATE accounts SET reports_to_user_id = NULL, metadata = metadata - 'join_date_self_set' "
                             "WHERE username LIKE 'pytest.%'"))
        await s.commit()
    return {"admin": await login(client, "admin"), "staff": await login(client, "staff")}


@pytest.mark.parametrize("q,lang,topic", [
    ("How do I become a member?", "en", "membership"), ("Comment devenir membre ?", "fr", "membership"),
    ("Ndashaka kuba umunyamuryango", "rw", "membership"), ("Where is your office? phone number?", "en", "contact"),
    ("How can I book a stand for the expo", "en", "stand"), ("I need a loan for my business", "en", "financing"),
    ("Is this staff card fake? how to verify", "en", "verify"),
])
def test_builtin_answers(q, lang, topic):
    a = _builtin(q, lang)
    assert a and a.topic == topic and a.text


def test_unknown_question_has_no_builtin_answer():
    assert _builtin("what is the weather on mars tonight", "en") is None


async def test_assistant_answers_learns_and_ignores_bots(client):
    async with ApexSession() as db:
        await db.execute(text("DELETE FROM ai_inquiries WHERE question ILIKE '%ciment%' OR question ILIKE 'buy cheap pills%'"))
        await db.commit()
    r = await client.post("/api/v1/public/ai/inquiry", json={"question": "How do I join PSF as a member?", "language": "en"})
    assert r.status_code == 201 and r.json()["source"] == "builtin" and r.json()["links"][0]["href"] == "/membership"
    unk = (await client.post("/api/v1/public/ai/inquiry", json={"question": f"Quel est le prix du ciment importé {secrets.token_hex(3)}",
                                                                 "language": "fr"})).json()
    assert unk["source"] == "fallback" and "PSF" in unk["answer"]
    bot = (await client.post("/api/v1/public/ai/inquiry", json={"question": "buy cheap pills", "website": "spam.example"})).json()
    assert bot["inquiry_id"] is None
    admin = await login(client, "admin")
    put = await client.put(f"/api/v1/admin/ai-inquiries/{unk['inquiry_id']}/answer", headers=H(admin),
                           json={"answer": "PSF does not set cement prices. Contact the Industry cluster for supplier lists.", "is_reusable": True})
    assert put.status_code == 200 and put.json()["answered_by"]
    again = (await client.post("/api/v1/public/ai/inquiry", json={"question": unk_q_similar(), "language": "fr"})).json()
    assert again["source"] == "learned" and "cement" in again["answer"]
    stats = (await client.get("/api/v1/admin/ai-inquiries/stats", headers=H(admin))).json()
    assert stats["reusable_answers"] >= 1 and stats["by_source"].get("builtin", 0) >= 1


def unk_q_similar() -> str:
    return "Quel est le prix du ciment importé au Rwanda"


async def test_signature_lifecycle(client, users, tok):
    s, a = H(tok["staff"]), H(tok["admin"])
    assert (await client.get("/api/v1/me/signing-key", headers=s)).json() == {"exists": False}
    assert (await client.post("/api/v1/me/signing-key", headers=s, json={"pin": "11111111"})).status_code == 422
    k = await client.post("/api/v1/me/signing-key", headers=s, json={"pin": "Kigali-2026!"})
    assert k.status_code == 201 and len(k.json()["fingerprint"]) == 64
    async with AccountsSession() as db:
        row = (await db.execute(text("SELECT encrypted_private_key, public_key FROM signing_keys WHERE key_id = :k"),
                                {"k": k.json()["key_id"]})).first()
    assert "Kigali" not in row[0] and row[0] != row[1]
    await client.post("/api/v1/me/work-entries", headers=s, json={"entry_date": "2026-09-10", "title": "Prepared EAC fair brief", "status": "done"})
    rep = (await client.post("/api/v1/me/reports", headers=s, json={"period_type": "monthly", "anchor": "2026-09-15"})).json()
    bad = await client.post(f"/api/v1/me/reports/{rep['report_id']}/submit", headers=s, json={"pin": "wrong-pin-123"})
    assert bad.status_code == 403
    assert (await client.get(f"/api/v1/reports/{rep['report_id']}", headers=s)).json()["status"] == "draft"
    sub = (await client.post(f"/api/v1/me/reports/{rep['report_id']}/submit", headers=s, json={"pin": "Kigali-2026!"})).json()
    assert sub["status"] == "submitted" and sub["signatures"][0]["purpose"] == "prepared"
    token = sub["signatures"][0]["verify_token"]
    v = (await client.get(f"/api/v1/public/signatures/{token}")).json()
    assert v["signature_valid"] and v["document_unchanged"] and v["signer_name"] == "Py Staff" and v["document_title"]
    async with AccountsSession() as db:
        await db.execute(text("UPDATE work_reports SET content = jsonb_set(content, '{summary}', '\"tampered\"') WHERE report_id = :r"),
                         {"r": rep["report_id"]})
        await db.commit()
    v2 = (await client.get(f"/api/v1/public/signatures/{token}")).json()
    assert v2["signature_valid"] and not v2["document_unchanged"]
    async with AccountsSession() as db:
        with pytest.raises(DBAPIError):
            await db.execute(text("UPDATE document_signatures SET signer_name = 'X' WHERE verify_token = :t"), {"t": token})
        await db.rollback()
    for _ in range(5):
        await client.post("/api/v1/me/signing-key", headers=s, json={"pin": "short"})
    assert (await client.get("/api/v1/public/signatures/not-a-real-token-1234")).status_code == 404


async def test_signing_lockout(client, users, tok):
    s = H(tok["admin"])
    await client.post("/api/v1/me/signing-key", headers=s, json={"pin": "Admin-Pin-2026"})
    await client.post("/api/v1/me/work-entries", headers=s, json={"entry_date": "2026-08-10", "title": "Board pack", "status": "done"})
    rep = (await client.post("/api/v1/me/reports", headers=s, json={"period_type": "monthly", "anchor": "2026-08-15", "replace": True})).json()
    codes = [(await client.post(f"/api/v1/me/reports/{rep['report_id']}/submit", headers=s, json={"pin": "nope-nope-1"})).status_code for _ in range(6)]
    assert codes[:5] == [403] * 5 and codes[5] == 423


async def test_posters(client, tok):
    a = H(tok["admin"])
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM posters WHERE slug LIKE 'pytest-%'"))
        await s.commit()
    body = {"slug": "pytest-beach-expo", "kicker": "Western Province", "title": "Rubavu Beach Expo 2026", "subtitle": "Lake Kivu",
            "date_text": "14 Dec 2026 – 3 Jan 2027", "venue": "Rubavu", "theme": "night", "layout": "split", "cta_url": "javascript:alert(1)"}
    assert (await client.post("/api/v1/content/posters", headers=a, json=body)).status_code == 422
    r = await client.post("/api/v1/content/posters", headers=a, json={**body, "cta_url": "/events"})
    assert r.status_code == 201
    assert (await client.get("/api/v1/public/posters/pytest-beach-expo")).status_code == 404
    await client.put(f"/api/v1/content/posters/{r.json()['poster_id']}", headers=a, json={**body, "cta_url": "/events", "is_published": True})
    assert (await client.get("/api/v1/public/posters/pytest-beach-expo")).json()["theme"] == "night"
    await client.post("/api/v1/public/posters/pytest-beach-expo/download")
    items = (await client.get("/api/v1/content/posters", headers=a)).json()["items"]
    assert next(i for i in items if i["slug"] == "pytest-beach-expo")["download_count"] == 1
    assert (await client.post("/api/v1/content/posters", headers=H(tok["staff"]), json=body)).status_code in (403, 422)


async def test_join_date_once_and_senior_flag(client, users, tok):
    s, a = H(tok["staff"]), H(tok["admin"])
    first = await client.post("/api/v1/people/me/join-date", json={"join_date": "2021-03-01"}, headers=s)
    assert first.status_code == 200 and first.json()["join_date"] == "2021-03-01" and first.json()["join_date_self_set"]
    assert (await client.post("/api/v1/people/me/join-date", json={"join_date": "2020-01-01"}, headers=s)).status_code == 409
    assert (await client.put(f"/api/v1/people/{users['staff']}/hr", headers=a, json={"join_date": str(date(2030, 1, 1))})).status_code == 422
    hr = await client.put(f"/api/v1/people/{users['staff']}/hr", headers=a, json={"join_date": "2020-06-01", "show_in_senior_management": True})
    assert hr.json()["join_date"] == "2020-06-01" and hr.json()["show_in_senior_management"] is True
    await client.put(f"/api/v1/people/{users['staff']}/hr", headers=a, json={})
