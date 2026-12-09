import shutil
from datetime import datetime, timezone
from pathlib import Path

from app.common.media import ALLOWED_PDF_MIME, MediaError as FileException, save_pdf, upload_root

__all__ = ["ALLOWED_PDF_MIME", "FileException", "save_pdf", "retire_upload", "RETIRED_DIR"]

RETIRED_DIR = "_deleted"   # GUIDE-029: replaced pictures/PDFs wait here; the nightly backup job empties entries older than 150 days


def retire_upload(public_path: str | None) -> str | None:
    """Move a replaced upload (e.g. "/uploads/events/7/cover/ab12.webp") to uploads/_deleted/YYYY-MM/… instead of
    leaving it beside the new one. Never raises: a missing file is simply ignored."""
    try:
        if not public_path or not public_path.startswith("/uploads/") or f"/{RETIRED_DIR}/" in public_path:
            return None
        root = upload_root()
        src = (root / public_path.removeprefix("/uploads/").split("?")[0]).resolve()
        if root not in src.parents or not src.is_file():
            return None
        dst = root / RETIRED_DIR / datetime.now(timezone.utc).strftime("%Y-%m") / src.relative_to(root)
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(src), str(dst))
        dst.touch()   # the 150-day clock starts now (move keeps the old date)
        return str(dst)
    except OSError:
        return None


def purge_retired(days: int = 150) -> int:
    """Delete retired files older than `days` (by the time they were moved). Returns how many were removed."""
    import time
    base = upload_root() / RETIRED_DIR
    if not base.is_dir():
        return 0
    cutoff, n = time.time() - days * 86400, 0
    for f in base.rglob("*"):
        try:
            if f.is_file() and f.stat().st_mtime < cutoff:
                f.unlink()
                n += 1
        except OSError:
            pass
    for d in sorted((p for p in base.rglob("*") if p.is_dir()), reverse=True):
        try:
            d.rmdir()
        except OSError:
            pass
    return n
