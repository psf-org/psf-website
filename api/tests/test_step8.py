"""Step 8: super admin holds every privilege, menu order, Business Connect reaches the admin, importer skips incomplete rows."""
import csv
import importlib.util
import sys
from pathlib import Path

from sqlalchemy import text

from app.db.engines import AccountsSession
from app.modules.access.menu import REGISTRY
from tests.conftest import login

_spec = importlib.util.spec_from_file_location("staff_import_s8", Path(__file__).resolve().parents[2] / "tools" / "staff_import.py")
si = importlib.util.module_from_spec(_spec)
sys.modules["staff_import_s8"] = si
_spec.loader.exec_module(si)


def H(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


async def test_super_admin_gets_every_privilege_including_new_ones():
    async with AccountsSession() as db:
        missing = (await db.execute(text(
            "SELECT count(*) FROM privileges p WHERE NOT EXISTS "
            "(SELECT 1 FROM role_privileges rp WHERE rp.role_code = 'R01' AND rp.privilege_id = p.privilege_id)"))).scalar_one()
        assert missing == 0
        pid = (await db.execute(text(
            "INSERT INTO privileges (privilege_name, privilege_description, category) "
            "VALUES ('pytest_new_privilege', 'pytest', 'test') RETURNING privilege_id"))).scalar_one()
        granted = (await db.execute(text(
            "SELECT count(*) FROM role_privileges WHERE role_code = 'R01' AND privilege_id = :p"), {"p": pid})).scalar_one()
        await db.rollback()
    assert granted == 1


def test_menu_groups_in_sidebar_order_and_keys_unique():
    assert [g.key for g in REGISTRY] == ["me", "work", "content", "programs", "engage", "people", "insights", "system"]
    keys = [i.key for g in REGISTRY for i in g.items]
    assert len(keys) == len(set(keys))
    programs = next(g for g in REGISTRY if g.key == "programs")
    assert [i.key for i in programs.items][:2] == ["engage.missions", "engage.connect"]


async def test_connect_profile_lands_for_admin(client, users):
    admin = H(await login(client, "admin"))
    r = await client.post("/api/v1/public/connect/profiles", json={
        "display_name": "Pytest Step8 Foods", "phone": "0788000222", "contact_name": "Py Test", "email": "py@example.com"})
    assert r.status_code == 201, r.text
    pid = r.json()["profile_id"]
    menu = (await client.get("/api/v1/me/menu", headers=admin)).json()["groups"]
    assert any(i["key"] == "engage.connect" for g in menu for i in g["items"])
    listed = await client.get("/api/v1/admin/connect/profiles?status=pending", headers=admin)
    assert listed.status_code == 200, listed.text
    assert any(p["profile_id"] == pid for p in listed.json()["items"])
    from app.db.engines import ApexSession
    async with ApexSession() as db:
        await db.execute(text("DELETE FROM bc_profiles WHERE profile_id = :p"), {"p": pid})
        await db.commit()


def test_new_person_without_email_is_skipped_not_fatal(tmp_path):
    extra = tmp_path / "extra.csv"
    with open(extra, "w", newline="", encoding="utf-8") as fh:
        w = csv.writer(fh)
        w.writerow(["first_name", "last_name", "position", "section", "sex", "phone", "email", "date_joined", "title_override", "level_of_study"])
        w.writerow(["Clement", "UWAJENEZA", "Chief Executive Officer", "CEO Office", "M", "", "", "", "", ""])
        w.writerow(["Nobody", "MAPPED", "Chief Juggler", "", "", "", "x@psf.org.rw", "", "", ""])
    people, skipped = [], []
    problems = si.apply_extra(people, extra, skipped)
    assert people == []
    assert len(skipped) == 1 and "Clement UWAJENEZA" in skipped[0] and "email" in skipped[0]
    assert len(problems) == 1 and "not mapped" in problems[0]
