"""GUIDE-026U: backups in the dashboard (System & security → Backups), super admin only.

  GET  /admin/backups                    backup sets on the server, newest first: weekly (full: both databases,
                                         uploads, logs), manual and nightly (databases + uploads, kept 7 nights)
  GET  /admin/backups/download?name=...  download one file of a set (recorded in the audit log)
  POST /admin/backups/cleanup            {"confirm": true}: delete the weekly sets older than the newest 5.
                                         Never automatic: the dashboard asks first, the daily SMS reminds.
A "set" = the files of one run (same time stamp): psf_accounts-…, psf_apex-…, uploads-…, logs-….
"""
from __future__ import annotations

import re
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel

from app.api.deps import get_current_user
from app.core.config import settings
from app.models import Account
from app.services.audit import write_audit

router = APIRouter(prefix="/admin/backups", tags=["system"])
KEEP_WEEKLY = 5
KINDS = ("weekly", "manual", "daily", "monthly")
STAMP = re.compile(r"^(?P<prefix>.+?)-(?P<stamp>\d{8}-\d{6})\.(?:sql\.gz|tar\.gz)$")


def _super(user: Account = Depends(get_current_user)) -> Account:
    if user.role_code != "R01":
        raise HTTPException(403, "Backups are for the super admin only.")
    return user


def _root() -> Path:
    return Path(settings.BACKUP_DIR)


def _sets() -> list[dict]:
    root, out = _root(), []
    for kind in KINDS:
        d = root / kind
        if not d.is_dir():
            continue
        groups: dict[str, list[Path]] = defaultdict(list)
        for p in d.iterdir():
            m = STAMP.match(p.name)
            if m and p.is_file():
                groups[m["stamp"]].append(p)
        for stamp, files in groups.items():
            at = datetime.strptime(stamp, "%Y%m%d-%H%M%S").replace(tzinfo=timezone.utc)
            out.append({"kind": kind, "stamp": stamp, "at": at.isoformat(),
                        "bytes": sum(f.stat().st_size for f in files),
                        "files": sorted(({"name": f"{kind}/{f.name}", "part": STAMP.match(f.name)["prefix"],
                                          "bytes": f.stat().st_size} for f in files), key=lambda x: x["part"])})
    return sorted(out, key=lambda s: s["stamp"], reverse=True)


def _excess(sets: list[dict]) -> list[dict]:
    weekly = [s for s in sets if s["kind"] == "weekly"]
    return weekly[KEEP_WEEKLY:]


@router.get("")
async def list_backups(_: Account = Depends(_super)):
    sets = _sets()
    ex = _excess(sets)
    return {"dir": str(_root()), "keep_weekly": KEEP_WEEKLY, "sets": sets[:40],
            "weekly_count": sum(1 for s in sets if s["kind"] == "weekly"),
            "excess": [{"stamp": s["stamp"], "at": s["at"], "bytes": s["bytes"]} for s in ex],
            "excess_bytes": sum(s["bytes"] for s in ex)}


@router.get("/download")
async def download(name: str = Query(..., max_length=200), user: Account = Depends(_super)):
    kind, _, fname = name.partition("/")
    if kind not in KINDS or not STAMP.match(fname) or "/" in fname:
        raise HTTPException(400, "Not a backup file name")
    path = (_root() / kind / fname).resolve()
    if path.parent != (_root() / kind).resolve() or not path.is_file():
        raise HTTPException(404, "Backup file not found")
    await write_audit(user_id=user.user_id, action_type="backup_download", entity_type="backup", entity_id=name[:100],
                      after_state={"bytes": str(path.stat().st_size)})
    return FileResponse(path, filename=fname, media_type="application/gzip")


class CleanupIn(BaseModel):
    confirm: bool = False


@router.post("/cleanup")
async def cleanup(body: CleanupIn, user: Account = Depends(_super)):
    if not body.confirm:
        raise HTTPException(400, "Confirm first: this deletes the old weekly backups for good.")
    ex = _excess(_sets())
    deleted, failed = [], []
    for s in ex:
        for f in s["files"]:
            p = _root() / f["name"]
            try:
                p.unlink()
                deleted.append(f["name"])
            except OSError as e:
                failed.append(f"{f['name']}: {e.strerror}")
    await write_audit(user_id=user.user_id, action_type="backup_cleanup", entity_type="backup", entity_id="weekly",
                      after_state={"deleted": str(len(deleted)), "failed": str(len(failed))})
    if failed and not deleted:
        raise HTTPException(500, "Could not delete (permissions). On the server: sudo psf backup clean")
    return {"deleted": deleted, "failed": failed, "kept": KEEP_WEEKLY}
