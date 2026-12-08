"""Step 22 (GUIDE-029): IT sets passwords for staff; staff cannot change their own while the pause lasts."""
from app.core.config import settings
from tests.conftest import PASSWORD, USERS, login


def H(t):
    return {"Authorization": f"Bearer {t}"}


async def test_it_sets_password_and_self_change_is_paused(client, users, monkeypatch):
    monkeypatch.setattr(settings, "PASSWORD_SELF_CHANGE_FROM", "2999-01-01")
    monkeypatch.setattr(settings, "PASSWORD_ADMINS", "")
    admin, staff = H(await login(client, "admin")), H(await login(client, "staff"))
    new = "Brand-New-Password-42"
    # staff cannot set someone's password, nor change their own during the pause
    assert (await client.post(f"/api/v1/staff/{users['admin']}/set-password", json={"password": new}, headers=staff)).status_code == 403
    r = await client.post("/api/v1/auth/password/change", json={"current_password": PASSWORD, "new_password": new}, headers=staff)
    assert r.status_code == 403 and "paused" in r.json()["detail"]
    # the super admin sets it; too short is refused
    assert (await client.post(f"/api/v1/staff/{users['staff']}/set-password", json={"password": "short-pass"}, headers=admin)).status_code == 400
    assert (await client.post(f"/api/v1/staff/{users['staff']}/set-password", json={"password": new}, headers=admin)).status_code == 204
    r = await client.post("/api/v1/auth/login", json={"email": USERS["staff"][1], "password": new})
    assert r.status_code == 200 and r.json()["requires_password_change"] is False
    # a list of password admins that does not include this admin → refused
    monkeypatch.setattr(settings, "PASSWORD_ADMINS", "someone.else@psf.org.rw")
    assert (await client.post(f"/api/v1/staff/{users['staff']}/set-password", json={"password": new + "x"}, headers=admin)).status_code == 403
    # after the pause, staff may change it again
    monkeypatch.setattr(settings, "PASSWORD_SELF_CHANGE_FROM", "2000-01-01")
    staff2 = H(r.json()["access_token"])
    r = await client.post("/api/v1/auth/password/change", json={"current_password": new, "new_password": PASSWORD}, headers=staff2)
    assert r.status_code == 204
