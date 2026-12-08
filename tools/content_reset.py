"""Clear test/dummy content before the real content goes in (GUIDE-029). Shows counts first; deletes only with --yes.

    api/.venv/bin/python tools/content_reset.py                          what would go (nothing deleted)
    api/.venv/bin/python tools/content_reset.py banners galleries ai audit --yes
On the server:  sudo psf app api/.venv/bin/python tools/content_reset.py banners --yes

Groups (pick any):
  banners      home carousel + adverts (banners) and their pictures
  galleries    photo galleries + their photos
  ai           questions people asked the website assistant (ai_inquiries). Its memory (ai_knowledge) is KEPT.
  audit        dashboard audit log, login attempts, user activity (history starts again from now)
  connect      Business Connect test data: profiles, photos, requests, meetings (sectors and venues kept)
  newsletters  newsletters and their PDFs/covers
  views        page-view statistics
Events are never touched: update them in the dashboard (dates, venue, details).
A backup is made first: on the laptop db_move export, on the server sudo psf backup now.
"""
from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
os.environ.setdefault("PSF_ENV_FILE", str(ROOT / "api" / ".env"))

GROUPS: dict[str, tuple[str, list[str]]] = {   # name → (database, tables in delete order)
    "banners": ("apex", ["banners"]),
    "galleries": ("apex", ["gallery_items", "galleries"]),
    "ai": ("apex", ["ai_inquiries"]),
    "audit": ("accounts", ["audit_logs", "login_attempts", "user_activity"]),
    "connect": ("apex", ["bc_meetings", "bc_connection_requests", "bc_profile_photos", "bc_profiles"]),
    "newsletters": ("apex", ["newsletters"]),
    "views": ("apex", ["page_views"]),
}


async def run(groups: list[str], yes: bool) -> int:
    from sqlalchemy import text
    from app.core.config import settings
    from app.db.engines import AccountsSession, ApexSession
    upload_root = (ROOT / "api" / settings.UPLOAD_ROOT).resolve() if not Path(settings.UPLOAD_ROOT).is_absolute() \
        else Path(settings.UPLOAD_ROOT)
    files: set[Path] = set()
    for g in groups:
        db, tables = GROUPS[g]
        async with (ApexSession if db == "apex" else AccountsSession)() as s:
            for t in tables:
                if not (await s.execute(text("SELECT to_regclass(:t) IS NOT NULL"), {"t": f"public.{t}"})).scalar():
                    print(f"  {g:12} {t:26} (no such table, skipped)")
                    continue
                n = (await s.execute(text(f'SELECT count(*) FROM "{t}"'))).scalar_one()  # noqa: S608
                cols = (await s.execute(text(
                    "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=:t "
                    "AND data_type IN ('text','character varying')"), {"t": t})).scalars().all()
                for c in cols:   # pictures/PDFs these rows point to
                    for (v,) in (await s.execute(text(f'SELECT "{c}" FROM "{t}" WHERE "{c}" LIKE \'/uploads/%\''))).all():  # noqa: S608
                        p = (upload_root / v.removeprefix("/uploads/").split("?")[0]).resolve()
                        if upload_root in p.parents:
                            files.add(p)
                print(f"  {g:12} {t:26} {n} row(s)")
                if yes and n:
                    await s.execute(text(f'DELETE FROM "{t}"'))  # noqa: S608
            if yes:
                await s.commit()
    existing = [f for f in files if f.is_file()]
    print(f"  files        {len(existing)} picture(s)/PDF(s) under {upload_root}")
    if not yes:
        print("Nothing deleted. Add --yes to delete the groups above.")
        return 0
    for f in existing:
        f.unlink(missing_ok=True)
    print("Deleted. The website shows the change within a minute (or: sudo psf restart web).")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("groups", nargs="*", help=" ".join(GROUPS))
    ap.add_argument("--yes", action="store_true")
    a = ap.parse_args()
    bad = [g for g in a.groups if g not in GROUPS]
    if bad or not a.groups:
        print(__doc__ if not a.groups else f"Unknown group(s): {' '.join(bad)}. Choose from: {' '.join(GROUPS)}")
        return 0 if not a.groups else 2
    if a.yes and sys.stdin.isatty() and input(f"Delete {' '.join(a.groups)} for good? Type DELETE: ").strip() != "DELETE":
        print("Cancelled.")
        return 1
    return asyncio.run(run(a.groups, a.yes))


if __name__ == "__main__":
    sys.exit(main())
