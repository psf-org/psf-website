import asyncio

import httpx

from app.core.config import settings
from app.modules.notify import sms
from app.services.sms_campaigns import calculate_segments


def test_message_keeps_every_line():
    raw = "Banyamuryango ba PSF,\r\n\r\n\r\nInama izaba ku wa 4.\r\nMurakoze​  \n"
    assert sms.prepare_message(raw) == "Banyamuryango ba PSF,\n\nInama izaba ku wa 4.\nMurakoze"


def test_payload_matches_the_script_that_lands():
    p = sms.intouch_payload(["0784557411"], "Hello Members", "PSF")
    assert p["recipients"] == "0784557411" and p["sender"] == "PSF" and p["concat"] == "1"
    assert p["type"] == p["msg_type"] == "unicode" and p["is_unicode"] == "1"
    assert p["dlrurl"] == settings.INTOUCH_SMS_DLR_URL


def test_segments_counted_as_sent():
    assert calculate_segments("x" * 70)[0] == 1
    assert calculate_segments("x" * 71)[0] == 2
    assert sms.sms_segments("x" * 134) == 2


def test_intouch_answer_details_are_read(monkeypatch):
    answer = {"details": [{"status": "Q", "sender": "PSF", "credits": 1, "messageid": 145547736,
                           "receipient": "+250784557411", "message": "hi"}], "success": True,
              "summary": {"credits": 1.0}}
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["body"] = request.content.decode()
        return httpx.Response(200, json=answer)

    monkeypatch.setattr(settings, "INTOUCH_SMS_USERNAME", "u")
    monkeypatch.setattr(settings, "INTOUCH_SMS_PASSWORD", "p")
    sms.set_sms_provider(sms.IntouchProvider(transport=httpx.MockTransport(handler)))
    try:
        r = asyncio.run(sms.send_sms("0784557411", "hi\r\nthere"))
    finally:
        sms.set_sms_provider(None)
    assert r.ok and r.message_id == "145547736"
    assert "is_unicode=1" in seen["body"] and "hi%0Athere" in seen["body"]
    assert sms.recipient_details(answer)["0784557411"]["status"] == "Q"
