import pytest
from sqlalchemy import text
from starlette.requests import Request

from app.api.router import iter_api_routes
from app.main import app
from app.db.engines import ApexSession
from app.modules.rbac import get_client_ip
from tests.conftest import PASSWORD, USERS, login


async def test_health(client):
    assert (await client.get("/api/v1/health")).json()["status"] == "ok"
    r = await client.get("/api/v1/health/db")
    assert r.status_code == 200 and r.json() == {
        "status": "ok",
        "db": "reachable",
        "apex": "reachable",
        "value": 1,
    }
    assert "x-request-id" in r.headers


def test_routes_are_unique_and_complete():
    seen = set()
    for methods, path, _ in iter_api_routes(app):
        for m in set(methods) - {"HEAD"}:
            assert (m, path) not in seen, f"duplicate route {m} {path}"
            seen.add((m, path))
    assert len(seen) > 150
    for must in [
        ("GET", "/api/v1/public/events"),
        ("GET", "/api/v1/public/events/{slug}"),
        ("POST", "/api/v1/public/views"),
        ("POST", "/api/v1/auth/login"),
        ("GET", "/api/v1/staff"),
    ]:
        assert must in seen, must


async def test_login_wrong_password_and_inactive(client, users):
    r = await client.post(
        "/api/v1/auth/login",
        json={"email": USERS["staff"][1], "password": "wrong-password-x"},
    )
    assert r.status_code == 401 and r.json()["detail"] == "Invalid credentials"
    r = await client.post(
        "/api/v1/auth/login", json={"email": USERS["inactive"][1], "password": PASSWORD}
    )
    assert r.status_code == 403
    r = await client.post(
        "/api/v1/auth/login", json={"email": "nobody@psf.org.rw", "password": PASSWORD}
    )
    assert r.status_code == 401


async def test_login_me_refresh_logout(client, users):
    r = await client.post(
        "/api/v1/auth/login", json={"email": USERS["admin"][1], "password": PASSWORD}
    )
    assert r.status_code == 200
    body = r.json()
    assert (
        body["user"]["user_id"] == users["admin"]
        and "user_manage" in body["user"]["privileges"]
    )
    assert client.cookies.get("psf_refresh")
    me = await client.get(
        "/api/v1/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"}
    )
    assert me.status_code == 200 and me.json()["username"] == "pytest.admin"
    ref = await client.post("/api/v1/auth/refresh")
    assert ref.status_code == 200 and ref.json()["access_token"]
    assert (await client.post("/api/v1/auth/logout")).status_code == 204
    assert (await client.post("/api/v1/auth/refresh")).status_code == 401
    client.cookies.clear()


async def test_auth_errors(client, users):
    assert (await client.get("/api/v1/auth/me")).status_code == 401
    r = await client.get(
        "/api/v1/auth/me", headers={"Authorization": "Bearer not-a-token"}
    )
    assert r.status_code == 401 and r.headers["www-authenticate"] == "Bearer"


async def test_privilege_enforced(client, users):
    staff = await login(client, "staff")
    admin = await login(client, "admin")
    client.cookies.clear()
    r = await client.get("/api/v1/staff", headers={"Authorization": f"Bearer {staff}"})
    assert r.status_code == 403 and "user_manage" in r.json()["detail"]
    r = await client.get("/api/v1/staff", headers={"Authorization": f"Bearer {admin}"})
    assert r.status_code == 200 and r.json()["total"] >= 3
    assert (
        await client.get(
            "/api/v1/dashboard/stats", headers={"Authorization": f"Bearer {admin}"}
        )
    ).status_code == 200
    assert (
        await client.get(
            "/api/v1/lookups", headers={"Authorization": f"Bearer {staff}"}
        )
    ).status_code == 200


@pytest.mark.parametrize(
    "path",
    [
        "/api/v1/public/posts",
        "/api/v1/public/events?status=all",
        "/api/v1/public/partners",
        "/api/v1/public/banners",
        "/api/v1/public/leadership",
        "/api/v1/public/newsletters",
        "/api/v1/public/trade-missions",
        "/api/v1/public/connect/sectors",
        "/api/v1/public/clusters",
        "/api/v1/public/galleries",
        "/api/v1/public/stats/overview",
        "/api/v1/public/testimonials",
        "/api/v1/public/inbox/testimonials",
    ],
)
async def test_public_reads(client, path):
    r = await client.get(path)
    assert r.status_code == 200, r.text


async def test_public_announcement_and_missing_event(client):
    assert (await client.get("/api/v1/public/announcements/active")).status_code in (
        200,
        204,
    )
    r = await client.get("/api/v1/public/events/no-such-event")
    assert r.status_code == 404


@pytest.fixture
async def apex_rows():
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM trade_missions WHERE slug='pytest-mission'"))
        await s.execute(
            text("DELETE FROM inbox_messages WHERE submitter_name='Pytest Voice'")
        )
        await s.execute(
            text(
                "INSERT INTO trade_missions (mission_code, slug, title_en, destination_country, departure_date, return_date,"
                " status, is_publicly_visible, max_participants) VALUES ('PYT-1','pytest-mission','Pytest Mission','Kenya',"
                " current_date + 30, current_date + 35, 'open', true, 1)"
            )
        )
        await s.execute(
            text(
                "INSERT INTO inbox_messages (category, body, submitter_name, submitter_email, is_testimonial_approved,"
                " testimonial_approved_at) VALUES ('testimonial','Great expo','Pytest Voice','v@x.rw', true, now())"
            )
        )
        await s.commit()
    yield
    async with ApexSession() as s:
        await s.execute(text("DELETE FROM trade_missions WHERE slug='pytest-mission'"))
        await s.execute(
            text("DELETE FROM inbox_messages WHERE submitter_name='Pytest Voice'")
        )
        await s.commit()


async def test_trade_mission_registration_and_waitlist(client, apex_rows):
    body = {"registrant_name": "Aline Uwase", "registrant_email": "aline@example.rw"}
    r1 = await client.post(
        "/api/v1/public/trade-missions/pytest-mission/register-interest", json=body
    )
    assert (
        r1.status_code == 200 and r1.json()["ok"] and "recorded" in r1.json()["message"]
    )
    r2 = await client.post(
        "/api/v1/public/trade-missions/pytest-mission/register-interest", json=body
    )
    assert r2.status_code == 200 and "waitlist" in r2.json()["message"]


async def test_inbox_testimonials_with_data(client, apex_rows):
    r = await client.get("/api/v1/public/inbox/testimonials")
    assert r.status_code == 200
    item = next(i for i in r.json()["items"] if i["submitter_name"] == "Pytest Voice")
    assert item["display_text"] == "Great expo"


def _req(peer, headers=()):
    return Request(
        {
            "type": "http",
            "client": (peer, 1),
            "headers": [(k.encode(), v.encode()) for k, v in headers],
        }
    )


def test_client_ip_trusts_only_proxies():
    assert (
        get_client_ip(_req("203.0.113.9", [("x-forwarded-for", "1.2.3.4")]))
        == "203.0.113.9"
    )
    assert (
        get_client_ip(
            _req(
                "127.0.0.1", [("x-forwarded-for", "1.2.3.4, 198.51.100.20, 127.0.0.1")]
            )
        )
        == "198.51.100.20"
    )
    assert (
        get_client_ip(_req("127.0.0.1", [("x-real-ip", "198.51.100.5")]))
        == "198.51.100.5"
    )
    assert (
        get_client_ip(_req("127.0.0.1", [("x-forwarded-for", "garbage")]))
        == "127.0.0.1"
    )


async def test_unhandled_errors_hide_internals():
    import httpx
    from fastapi import APIRouter

    from app.main import create_app

    app = create_app()
    boom = APIRouter()

    @boom.get("/boom")
    async def _boom():
        raise RuntimeError("secret detail")

    app.include_router(boom)
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app, raise_app_exceptions=False),
        base_url="http://t",
    ) as c:
        r = await c.get("/boom")
    assert (
        r.status_code == 500
        and "secret" not in r.text
        and r.json()["code"] == "internal_error"
    )
