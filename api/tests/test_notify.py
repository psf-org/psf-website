import httpx
import pytest

from app.core.config import settings
from app.modules.notify import email as email_mod
from app.modules.notify import (
    normalize_many,
    normalize_to_local,
    send_email,
    send_sms,
    sms_segments,
    to_international,
)
from app.modules.notify.sms import IntouchProvider, set_sms_provider
from app.services.sms import send_sms_intouch, send_sms_intouch_batch


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("0788123456", "0788123456"),
        ("+250788123456", "0788123456"),
        ("250 788 123 456", "0788123456"),
        ("00250722123456", "0722123456"),
        ("788123456", "0788123456"),
        ("0738123456", "0738123456"),
        ("0798123456", "0798123456"),
        ("0712345678", None),
        ("12345", None),
        ("", None),
        (None, None),
    ],
)
def test_normalize(raw, expected):
    assert normalize_to_local(raw) == expected


def test_normalize_many_dedups_and_reports():
    valid, invalid = normalize_many(
        ["0788123456", "+250788123456", "bad", "0722000000"]
    )
    assert valid == ["0788123456", "0722000000"] and invalid == ["bad"]
    assert to_international("0788123456") == "+250788123456"


def test_segments():
    assert sms_segments("a" * 160) == 1 and sms_segments("a" * 161) == 2
    assert sms_segments("Murakoze cyane") == 1
    assert sms_segments("é" * 70) == 1
    assert sms_segments("ŝ" * 71) == 2


@pytest.fixture
def intouch(monkeypatch):
    seen = {}

    def handler(request: httpx.Request):
        seen["auth"] = request.headers.get("authorization")
        seen["body"] = dict(httpx.QueryParams(request.content.decode()))
        return httpx.Response(200, json={"success": True, "response_code": "MSG-77"})

    monkeypatch.setattr(settings, "INTOUCH_SMS_USERNAME", "u")
    monkeypatch.setattr(settings, "INTOUCH_SMS_PASSWORD", "p")
    set_sms_provider(IntouchProvider(transport=httpx.MockTransport(handler)))
    yield seen
    set_sms_provider(None)


async def test_intouch_payload_and_result(intouch):
    r = await send_sms(["+250788123456", "0722000000", "bad"], "Murakoze")
    assert r.ok and r.message_id == "MSG-77" and r.invalid == ["bad"]
    assert intouch["body"]["recipients"] == "0788123456,0722000000"
    assert intouch["body"]["sender"] == "PSF" and intouch["body"]["type"] == "unicode"
    assert intouch["auth"].startswith("Basic ")


async def test_legacy_sms_shims_keep_shapes(intouch):
    batch = await send_sms_intouch_batch(["0788123456"], "Hi")
    assert batch["success"] is True and batch["_normalized_recipients"] == [
        "0788123456"
    ]
    single = await send_sms_intouch("0788123456", "Hi")
    assert single == {"ok": True, "message_id": "MSG-77"}


async def test_intouch_failure_is_reported(monkeypatch):
    monkeypatch.setattr(settings, "INTOUCH_SMS_USERNAME", "u")
    monkeypatch.setattr(settings, "INTOUCH_SMS_PASSWORD", "p")
    set_sms_provider(
        IntouchProvider(
            transport=httpx.MockTransport(
                lambda r: httpx.Response(502, text="bad gateway")
            )
        )
    )
    try:
        r = await send_sms("0788123456", "Hi")
    finally:
        set_sms_provider(None)
    assert not r.ok and "Non-JSON" in r.error


async def test_no_valid_recipients():
    r = await send_sms(["nope"], "Hi")
    assert not r.ok and r.error.startswith("No valid recipients")


async def test_email_smtp_builds_and_sends(monkeypatch):
    sent = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            sent["host"] = (host, port)

        def __enter__(self):
            return self

        def __exit__(self, *a):
            return False

        def starttls(self, context):
            sent["tls"] = True

        def login(self, u, p):
            sent["login"] = u

        def send_message(self, msg):
            sent["msg"] = msg

    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "smtp")
    monkeypatch.setattr(settings, "SMTP_HOST", "mail.psf.org.rw")
    monkeypatch.setattr(settings, "SMTP_USERNAME", "bot")
    monkeypatch.setattr(email_mod.smtplib, "SMTP", FakeSMTP)
    r = await send_email(
        "a@b.rw",
        "Newsletter",
        "Plain",
        html="<p>Hi</p>",
        headers={"List-Unsubscribe": "<https://psf.org.rw/u/x>"},
    )
    assert (
        r.ok
        and sent["tls"]
        and sent["login"] == "bot"
        and sent["host"] == ("mail.psf.org.rw", 587)
    )
    msg = sent["msg"]
    assert (
        msg["List-Unsubscribe"] == "<https://psf.org.rw/u/x>"
        and msg.get_content_type() == "multipart/alternative"
    )


async def test_email_disabled_reports_error(monkeypatch):
    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "disabled")
    r = await send_email("a@b.rw", "x", "y")
    assert not r.ok and "disabled" in r.error
