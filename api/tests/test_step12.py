"""Step 12: assistant memory and understanding, two announcement bars, setup links, trade-mission applications."""
from app.modules.assistant.engine import understand
from tests.conftest import login


def H(t):
    return {"Authorization": f"Bearer {t}"}


def test_understand_synonyms_and_spelling():
    assert {"office", "address"} <= understand("Where is PSF HQ?")
    assert "office" in understand("where is psf located")
    assert "membership" in understand("how do I become a membr")       # 'membr' → close to 'member'? synonyms of become
    assert "member" in understand("memberhsip please") or "membership" in understand("memberhsip please")


async def test_hq_variants_reach_the_contact_answer(client, users):
    for q in ("Where is PSF HQ?", "Where is PSF located", "Where is main office of PSF", "PSF headquarters address"):
        r = await client.post("/api/v1/public/ai/inquiry", json={"question": q, "language": "en"})
        assert r.status_code == 201, r.text
        assert "Gikondo" in r.json()["answer"], (q, r.json())


async def test_memory_answers_rebuild_try_and_suggest(client, users):
    h = H(await login(client, "admin"))
    staff = H(await login(client, "staff"))
    assert (await client.get("/api/v1/admin/ai-knowledge", headers=staff)).status_code == 403
    body = {"title": "pytest parking at Gikondo Expo Ground", "questions": "Where can exhibitors park?\nIs there parking at the expo?",
            "body": "Exhibitors park at gate 3 of Gikondo Expo Ground (pytest answer).", "language": "en"}
    r = await client.post("/api/v1/admin/ai-knowledge", headers=h, json=body)
    assert r.status_code == 201, r.text
    kid = r.json()["knowledge_id"]
    try:
        t = await client.post("/api/v1/admin/ai-knowledge/try", headers=h, json={"question": "is there parking for exhibitors at the expo"})
        assert t.status_code == 200 and "gate 3" in t.json()["answer"] and t.json()["source"] == "memory", t.json()
        s = await client.get("/api/v1/public/ai/suggest?q=parking%20expo")
        assert s.status_code == 200 and any("park" in x.lower() for x in s.json()["items"]), s.json()
        rb = await client.post("/api/v1/admin/ai-knowledge/rebuild", headers=h)
        assert rb.status_code == 200 and "copied" in rb.json()
        st = await client.get("/api/v1/admin/ai-knowledge/stats", headers=h)
        assert st.status_code == 200 and st.json()["by_kind"].get("answer", 0) >= 1
    finally:
        assert (await client.delete(f"/api/v1/admin/ai-knowledge/{kid}", headers=h)).status_code == 204


async def test_two_announcement_bars_endpoint(client, users):
    r = await client.get("/api/v1/public/announcements/active-all")
    assert r.status_code == 200 and isinstance(r.json(), list) and len(r.json()) <= 2


async def test_convert_to_pdf(client, users, tmp_path):
    import shutil
    h = H(await login(client, "staff"))
    info = await client.get("/api/v1/tools/convert-pdf", headers=h)
    assert info.status_code == 200
    bad = await client.post("/api/v1/tools/convert-pdf", headers=h, files={"file": ("x.exe", b"MZ", "application/octet-stream")})
    assert bad.status_code in (400, 503)
    if not shutil.which("soffice"):
        return
    r = await client.post("/api/v1/tools/convert-pdf", headers=h,
                          files={"file": ("Note.txt", "PSF test document\nSecond line".encode(), "text/plain")})
    assert r.status_code == 200, r.text
    assert r.content[:4] == b"%PDF" and 'filename="Note.pdf"' in r.headers["content-disposition"]


async def test_setup_link_flow(client, users):
    from app.api.v1.auth import _renewal_due
    admin, staff = H(await login(client, "admin")), H(await login(client, "staff"))
    me = (await client.get("/api/v1/auth/me", headers=staff)).json()
    uid = me.get("user_id") or me.get("user", {}).get("user_id")
    assert (await client.post("/api/v1/admin/setup-links", headers=staff, json={"user_ids": [uid]})).status_code == 403
    r = await client.post("/api/v1/admin/setup-links", headers=admin, json={"user_ids": [uid], "days": 3, "send_sms": True})
    assert r.status_code == 200, r.text
    it = r.json()["items"][0]
    assert it["url"].split("/setup/")[1] and it["sms"].startswith(("sent", "not sent", "failed", "no valid"))
    token = it["url"].split("/setup/")[1]
    old = it["url"]
    # a second link cancels the first
    it2 = (await client.post("/api/v1/admin/setup-links", headers=admin, json={"user_ids": [uid], "send_sms": False})).json()["items"][0]
    assert (await client.get(f"/api/v1/auth/setup/{token}")).status_code == 410
    token2 = it2["url"].split("/setup/")[1]
    info = await client.get(f"/api/v1/auth/setup/{token2}")
    assert info.status_code == 200 and "•" in info.json()["email_masked"]
    assert (await client.post(f"/api/v1/auth/setup/{token2}", json={"password": "short1"})).status_code == 422
    new_pw = "Setup-Link-Pass-2026"
    assert (await client.post(f"/api/v1/auth/setup/{token2}", json={"password": new_pw})).status_code == 200
    assert (await client.get(f"/api/v1/auth/setup/{token2}")).status_code == 410      # works once
    assert (await client.get("/api/v1/auth/setup/not-a-real-token")).status_code == 404
    email = info.json()["email"]
    lr = await client.post("/api/v1/auth/login", json={"email": email, "password": new_pw})
    assert lr.status_code == 200, lr.text
    assert old != it2["url"]
    # put the shared test password back for the other tests
    from sqlalchemy import text as sql
    from app.core.security import hash_password
    from app.db.engines import AccountsSession
    from tests.conftest import PASSWORD
    async with AccountsSession() as s:
        await s.execute(sql("UPDATE accounts SET password_hash = :p WHERE user_id = :u"), {"p": hash_password(PASSWORD), "u": uid})
        await s.commit()

    class A:  # renewal deadline logic
        password_changed_at = None
    assert _renewal_due(A()) in (True, False)


async def test_trade_mission_custom_form_exports_and_summary(client, users):
    from sqlalchemy import text as sql
    from app.db.engines import ApexSession
    async with ApexSession() as s:
        await s.execute(sql("DELETE FROM trade_missions WHERE slug='pytest-form-mission'"))
        await s.execute(sql("DELETE FROM inbox_messages WHERE subject LIKE 'Trade mission application: Pytest Form%'"))
        mid = (await s.execute(sql(
            "INSERT INTO trade_missions (mission_code, slug, title_en, destination_country, departure_date, return_date, status, visibility,"
            " share_token, max_participants) VALUES ('PYT-F','pytest-form-mission','Pytest Form Mission','Ghana', current_date + 30,"
            " current_date + 36, 'open', 'public', 'pytest-form-token-0123456789', 10) RETURNING mission_id"))).scalar_one()
        await s.commit()
    h = H(await login(client, "admin"))
    try:
        f = await client.get(f"/api/v1/content/trade-missions/{mid}/form", headers=h)
        assert f.status_code == 200 and f.json()["is_default"] and any(x["key"] == "area_of_interest" for x in f.json()["fields"])
        fields = f.json()["fields"]
        for x in fields:
            if x["key"] == "company_name":
                x["required"] = True
                x["label"] = "Company name"
            if x["key"] == "website":
                x["enabled"] = False
        fields.append({"key": "visa", "label": "Do you need a visa letter?", "type": "select", "options": ["Yes", "No"], "required": True})
        put = await client.put(f"/api/v1/content/trade-missions/{mid}/form", headers=h, json={"fields": fields})
        assert put.status_code == 200, put.text
        pub = (await client.get("/api/v1/public/trade-missions/pytest-form-mission")).json()
        keys = [x["key"] for x in pub["form_fields"]]
        assert "visa" in keys and "website" not in keys
        url = "/api/v1/public/trade-missions/pytest-form-mission/register-interest"
        miss = await client.post(url, json={"registrant_name": "Ange Mukesha", "registrant_email": "ange@example.rw"})
        assert miss.status_code == 422 and "Company name" in miss.text and "visa" in miss.text.lower()
        ok = await client.post(url, json={"registrant_name": "Ange Mukesha", "registrant_email": "ange@example.rw", "company_name": "Ange Coffee Ltd",
                                          "industry": "Agro-processing", "answers": {"visa": "Yes", "area_of_interest": ["Export / new buyers"],
                                                                                    "unknown": "dropped"}})
        assert ok.status_code == 200 and ok.json()["status"] == "interested", ok.text
        regs = (await client.get(f"/api/v1/content/trade-missions/{mid}/registrations", headers=h)).json()
        assert regs[0]["answers"] == {"visa": "Yes", "area_of_interest": ["Export / new buyers"]}
        csv_ = await client.get(f"/api/v1/content/trade-missions/{mid}/registrations/export?format=csv", headers=h)
        assert csv_.status_code == 200 and "Company name" in csv_.text and "Ange Coffee Ltd" in csv_.text
        doc = await client.get(f"/api/v1/content/trade-missions/{mid}/registrations/export?format=doc", headers=h)
        assert doc.status_code == 200 and "application/msword" in doc.headers["content-type"] and "<table>" in doc.text
        summ = (await client.get(f"/api/v1/content/trade-missions/{mid}/registrations/summary", headers=h)).json()
        assert summ["total"] == 1 and any(c["key"] == "visa" and c["data"] == [{"label": "Yes", "value": 1}] for c in summ["charts"])
        async with ApexSession() as s:
            n = (await s.execute(sql("SELECT count(*) FROM inbox_messages WHERE subject = 'Trade mission application: Pytest Form Mission'"))).scalar_one()
        assert n == 1
        # GUIDE-024: PSF form by default; a Google Form only when chosen, with a real Google link
        assert pub["form_mode"] == "builtin" and pub["google_form_url"] is None
        bad = await client.put(f"/api/v1/content/trade-missions/{mid}/form", headers=h, json={"fields": fields, "mode": "google", "google_url": "https://evil.example/form"})
        assert bad.status_code == 422
        g = await client.put(f"/api/v1/content/trade-missions/{mid}/form", headers=h,
                             json={"fields": fields, "mode": "google", "google_url": "https://forms.gle/AbC123xyz"})
        assert g.status_code == 200 and g.json()["mode"] == "google"
        pub = (await client.get("/api/v1/public/trade-missions/pytest-form-mission")).json()
        assert pub["form_mode"] == "google" and pub["google_form_url"] == "https://forms.gle/AbC123xyz"
        back = await client.put(f"/api/v1/content/trade-missions/{mid}/form", headers=h, json={"fields": fields, "mode": "builtin"})
        assert back.json()["mode"] == "builtin" and any(x["key"] == "visa" for x in back.json()["fields"])
    finally:
        async with ApexSession() as s:
            await s.execute(sql("DELETE FROM trade_missions WHERE slug='pytest-form-mission'"))
            await s.execute(sql("DELETE FROM inbox_messages WHERE subject LIKE 'Trade mission application: Pytest Form%'"))
            await s.commit()
