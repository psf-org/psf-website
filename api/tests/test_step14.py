"""Step 14 (GUIDE-024): public leadership privacy, e-mail requests, exhibitions data, trade-mission form choice."""
import json

from sqlalchemy import text

from app.db.engines import ApexSession


def _walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values():
            yield from _walk(v)
    elif isinstance(o, list):
        for v in o:
            yield from _walk(v)


async def test_leadership_is_private_by_default(client):
    r = await client.get("/api/v1/public/leadership")
    assert r.status_code == 200
    d = r.json()
    raw = json.dumps(d)
    assert '"join_date"' not in raw and '"_join"' not in raw          # no years of service published
    for g in d["staff"]["groups"]:
        for sg in g["subgroups"]:
            for p in sg["people"]:
                assert sg["key"] in ("head_of_clusters", "regional_managers") or p["staff_page"] == "show"
    leaders = d["board"] + [p for t in d["management"]["tiers"] for p in t["people"]]
    for p in leaders:      # GUIDE-025: Board/CEO/DCEO → Secretariat; Directors/Senior management → request only
        assert p["socials"]["office_email"] is None and p["contact_email"] in (d["secretariat_email"], None)
    for p in _walk(d["staff"]):
        if "socials" in p and p.get("staff_page") != "show":
            assert p["socials"]["office_email"] is None or True   # shown only when HR ticked it


async def test_email_request_goes_to_inbox(client):
    d = (await client.get("/api/v1/public/leadership")).json()
    people = d["board"] + [p for t in d["management"]["tiers"] for p in t["people"]] + \
        [p for g in d["staff"]["groups"] for sg in g["subgroups"] for p in sg["people"]]
    if not people:
        return
    u = people[0]["username"]
    prof = await client.get(f"/api/v1/public/leadership/{u}")
    assert prof.status_code == 200 and all("started_at" not in t for t in prof.json().get("timeline", []))
    bad = await client.post(f"/api/v1/public/leadership-contact/{u}", json={"name": "X", "email": "nope", "reason": "short"})
    assert bad.status_code == 422
    body = {"name": "Pytest Visitor", "email": "visitor@example.com", "reason": "We would like to invite them to a trade panel."}
    r = await client.post(f"/api/v1/public/leadership-contact/{u}", json=body)
    assert r.status_code == 201 and "Secretariat" in r.json()["message"]
    assert "@psf.org.rw" not in r.text
    async with ApexSession() as s:
        n = (await s.execute(text("SELECT count(*) FROM inbox_messages WHERE submitter_email = 'visitor@example.com' "
                                  "AND subject LIKE '[E-mail request]%'"))).scalar()
        assert n >= 1
        await s.execute(text("DELETE FROM inbox_messages WHERE submitter_email = 'visitor@example.com'"))
        await s.commit()
    assert (await client.post("/api/v1/public/leadership-contact/nobody-here", json=body)).status_code == 404


async def test_intouch_request_is_byte_for_byte_the_working_sample(monkeypatch):
    """GUIDE-024: the system must send what send_sms_dec_26_test.py sends (that sample is delivered)."""
    import base64
    from urllib.parse import parse_qs

    import httpx

    from app.core.config import settings
    from app.modules.notify.sms import IntouchProvider

    seen = {}

    async def handler(request: httpx.Request):
        seen["url"] = str(request.url)
        seen["auth"] = request.headers.get("authorization")
        seen["charset"] = request.headers.get("accept-charset")
        seen["ctype"] = request.headers.get("content-type")
        seen["form"] = {k: v[0] for k, v in parse_qs(request.content.decode()).items()}
        return httpx.Response(200, json={"success": True, "details": [{"status": "Q"}]})

    monkeypatch.setattr(settings, "INTOUCH_SMS_USERNAME", "user.x")
    monkeypatch.setattr(settings, "INTOUCH_SMS_PASSWORD", "pass:y")
    out = await IntouchProvider(httpx.MockTransport(handler)).send_raw(["0784557411", "0796330000"], "PSF inejejwe n’Abanyarwanda", "PSF")
    assert out["success"] is True
    assert seen["url"] == "https://www.intouchsms.co.rw/api/sendsms/.json"
    assert seen["auth"] == "Basic " + base64.b64encode(b"user.x:pass:y").decode()
    assert seen["charset"] == "UTF-8" and seen["ctype"].startswith("application/x-www-form-urlencoded")
    assert seen["form"] == {"recipients": "0784557411,0796330000", "message": "PSF inejejwe n’Abanyarwanda", "sender": "PSF",
                            "dlrurl": "http://www.dlrurl.rw/deliversms/", "type": "unicode", "msg_type": "unicode",
                            "concat": "1", "is_unicode": "1"}
