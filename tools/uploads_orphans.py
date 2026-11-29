"""List uploaded files that no database row points to (old demo photos, replaced images).

    api/.venv/bin/python tools/uploads_orphans.py            # report only, changes nothing
    api/.venv/bin/python tools/uploads_orphans.py --move     # move them to <UPLOAD_ROOT>/../uploads-orphans/<date>/

Every text and JSON column of both databases is scanned for each file's path, so a file used anywhere
(photo, cover, gallery item, article body, banner) is kept. Moved files can be put back by moving them
back; delete the orphans folder yourself once the site looks right.
"""
from __future__ import annotations

import datetime as dt
import os
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from migrate import DBS, ROOT, connect, env, url_for

COLS = """SELECT table_name, column_name FROM information_schema.columns
WHERE table_schema = 'public' AND data_type IN ('text', 'character varying', 'json', 'jsonb')"""


def referenced_text(values) -> str:
    chunks = []
    for db in DBS:
        with connect(url_for(db, values)) as conn:
            for table, column in conn.execute(COLS).fetchall():
                rows = conn.execute(
                    f'SELECT "{column}"::text FROM "{table}" WHERE "{column}"::text LIKE %s', ("%/%",)
                ).fetchall()
                chunks.extend(r[0] for r in rows if r[0])
    return "\n".join(chunks)


def main() -> None:
    values = env()
    root = Path(os.environ.get("UPLOAD_ROOT") or values.get("UPLOAD_ROOT", "./uploads"))
    if not root.is_absolute():
        root = (ROOT / "api" / root).resolve()
    if not root.is_dir():
        sys.exit(f"upload folder not found: {root}")
    text = referenced_text(values)
    orphans = [p for p in sorted(root.rglob("*")) if p.is_file() and str(p.relative_to(root)) not in text]
    size = sum(p.stat().st_size for p in orphans)
    for p in orphans:
        print(p.relative_to(root))
    print(f"\n{len(orphans)} unreferenced files, {size / 1_048_576:.1f} MB, in {root}")
    if "--move" in sys.argv and orphans:
        dest = root.parent / "uploads-orphans" / dt.date.today().isoformat()
        for p in orphans:
            target = dest / p.relative_to(root)
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(p), target)
        print(f"moved to {dest}")


if __name__ == "__main__":
    main()
