"""Bring the content of the old psf.org.rw (exported with tools/content_export.sh) into the new databases.

Before: the export is unpacked in ~/psf-private/export/psf-content-<date>/ and its media cleaned into media-clean/
(tools/media_clean.py). The old tables are loaded by this script itself into temporary schemas legacy_accounts and
legacy_apex (from legacy/*.ddl.sql and csv/), and dropped again after --apply. Then, on the LAPTOP:

    api/.venv/bin/python tools/legacy_import.py ~/psf-private/export/psf-content-2026-11-23_2303            # dry run: report only
    api/.venv/bin/python tools/legacy_import.py ~/psf-private/export/psf-content-2026-11-23_2303 --apply    # do it

What it does (nothing that exists is overwritten; every step is reported):
  people     match old accounts to today's by e-mail (then username). Today's record wins; the old one only fills
             what is empty today: profile photo, biography, LinkedIn/X links, join date.
             Board members (BD.. positions) and management missing today are created (inactive login, no password).
             Test/demo accounts and inactive old accounts are ignored. Roles and privileges are never copied.
  articles   every old article whose web address (slug) is not used today, author = --author (William by default),
             cover picture copied to uploads/articles/<new id>/cover/.
  partners   old partners whose name is not used today, logo copied.
  others     announcements (old ones stay ended by their own dates), Business Connect sectors and venues not there yet.
Pictures come from media-clean/ only (re-encoded copies, never the raw files from the old server).
Everything runs in one transaction per database: if one row fails, nothing of that database is written.
"""
from __future__ import annotations

import argparse
import re
import secrets
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from migrate import connect, env, url_for

DEMO = {"test_admin", "test_editor", "test_staff", "bruno.fernandez", "cristiano.ronaldo", "james.bryant",
        "francois.muneza", "annete.musabye", "charles.nunez"}
PERSON_FILL = ("biography", "join_date", "date_of_birth", "gender", "nationality")
SOCIAL_KEYS = ("linkedin", "twitter", "socials")
NEVER_COPY = {"user_id", "password_hash", "role_code", "staff_code", "must_change_password", "failed_login_attempts",
              "locked_until", "last_login_at", "created_at", "updated_at", "full_name"}


def cols(conn, schema: str, table: str, insertable: bool = False) -> list[str]:
    q = ("SELECT a.attname FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid JOIN pg_namespace n ON n.oid = c.relnamespace "
         "WHERE n.nspname = %s AND c.relname = %s AND a.attnum > 0 AND NOT a.attisdropped")
    if insertable:
        q += " AND a.attgenerated = '' AND a.attidentity = ''"
    return [r[0] for r in conn.execute(q + " ORDER BY a.attnum", (schema, table)).fetchall()]


def has_table(conn, schema: str, table: str) -> bool:
    return conn.execute("SELECT to_regclass(%s) IS NOT NULL", (f"{schema}.{table}",)).fetchone()[0]


def rows(conn, sql: str, params=()) -> list[dict]:
    cur = conn.execute(sql, params)
    names = [d.name for d in cur.description]
    return [dict(zip(names, r)) for r in cur.fetchall()]


def rel(path: str | None) -> str | None:
    if not path:
        return None
    p = re.sub(r"^https?://[^/]+", "", path)
    p = re.sub(r"^/?(api/)?uploads/", "", p).split("?")[0]
    return None if ".." in p or not p else p


class Media:
    def __init__(self, export: Path, uploads: Path, apply: bool):
        self.src, self.dst, self.apply = export / "media-clean", uploads, apply
        self.copied = 0
        self.missing: list[str] = []

    def copy(self, old_path: str | None, new_rel: str) -> str | None:
        r = rel(old_path)
        if not r:
            return None
        src = self.src / r
        if not src.is_file():
            self.missing.append(r)
            return None
        target = self.dst / new_rel
        if self.apply:
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(src, target)
        self.copied += 1
        return f"/uploads/{new_rel}"


COPY_LINE = re.compile(r"^\\copy (legacy_(?:accounts|apex))\.(\w+) \(([^)]*)\) FROM '(csv/[^']+)'", re.MULTILINE)


def load_legacy(conn, export: Path, short: str) -> int:
    """Create schema legacy_<short> from the export folder (legacy/<short>.ddl.sql + csv/*.csv), the same thing
    legacy/load_<short>.sql does with psql. Needed because those copies are temporary and often gone."""
    ddl = export / "legacy" / f"{short}.ddl.sql"
    load = export / "legacy" / f"load_{short}.sql"
    if not ddl.is_file() or not load.is_file():
        sys.exit(f"{ddl} or {load} is missing: is {export} the unpacked psf-content-<date> folder?")
    conn.execute(ddl.read_text(encoding="utf-8"))
    n = 0
    for schema, table, cols_, csv in COPY_LINE.findall(load.read_text(encoding="utf-8")):
        with conn.cursor().copy(f"COPY {schema}.{table} ({cols_}) FROM STDIN WITH (FORMAT csv, HEADER true)") as cp:
            cp.write((export / csv).read_bytes())
        n += 1
    return n


def uploads_dir(values: dict) -> Path:
    u = values.get("UPLOAD_ROOT") or "./uploads"
    p = Path(u)
    return p if p.is_absolute() else (ROOT / "api" / p).resolve()


def import_people(conn, media: Media, report: list[str]) -> None:
    if not has_table(conn, "legacy_accounts", "accounts"):
        report.append("people: schema legacy_accounts not loaded, skipped (psql … -f legacy/load_accounts.sql)")
        return
    old = rows(conn, "SELECT * FROM legacy_accounts.accounts WHERE status = 'active' ORDER BY user_id")
    old = [o for o in old if o.get("username") not in DEMO]
    now_cols = set(cols(conn, "public", "accounts", insertable=True))
    common = [c for c in cols(conn, "legacy_accounts", "accounts") if c in now_cols and c not in NEVER_COPY]
    matched = created = filled = 0
    for o in old:
        cur = rows(conn, "SELECT * FROM accounts WHERE lower(email) = lower(%s) OR lower(username) = lower(%s) "
                         "ORDER BY (lower(email) = lower(%s)) DESC LIMIT 1", (o.get("email") or "", o.get("username") or "", o.get("email") or ""))
        if cur:
            n = cur[0]
            matched += 1
            changes = {}
            photo_file = rel(n.get("profile_photo_path"))
            if o.get("profile_photo_path") and (not photo_file or not (media.dst / photo_file).is_file()):
                new = media.copy(o["profile_photo_path"], f"avatars/{n['user_id']}/{Path(rel(o['profile_photo_path']) or 'x').name}")
                if new:
                    changes["profile_photo_path"] = new
            for c in PERSON_FILL:
                if c in common and not n.get(c) and o.get(c):
                    changes[c] = o[c]
            if "metadata" in common and isinstance(o.get("metadata"), dict):
                meta = dict(n.get("metadata") or {})
                add = {k: v for k, v in o["metadata"].items() if k in SOCIAL_KEYS and v and not meta.get(k)}
                if add:
                    meta.update(add)
                    changes["metadata"] = meta
            if changes:
                filled += 1
                from psycopg.types.json import Jsonb
                sets = ", ".join(f"{c} = %s" for c in changes)
                conn.execute(f"UPDATE accounts SET {sets} WHERE user_id = %s",
                             [Jsonb(v) if isinstance(v, dict) else v for v in changes.values()] + [n["user_id"]])
                report.append(f"  filled  {n['username']:<28} {', '.join(changes)}")
            continue
        pos = (o.get("position_code") or "")
        if not (pos.startswith("BD") or o.get("role_code") in ("R06", "R07", "R10")):
            report.append(f"  skipped {o.get('username'):<28} not in today's staff list (add through the staff import if still employed)")
            continue
        data = {c: o.get(c) for c in common if o.get(c) is not None}   # empty → today's default
        data["role_code"] = "R07" if pos.startswith("BD") else "R09"
        data["password_hash"] = "!" + secrets.token_hex(16)   # no usable password: HR sends an invitation when needed
        if "must_change_password" in now_cols:
            data["must_change_password"] = True
        photo = data.pop("profile_photo_path", None)
        from psycopg.types.json import Jsonb
        names = list(data)
        try:
            with conn.transaction():
                new_id = conn.execute(f"INSERT INTO accounts ({', '.join(names)}) VALUES ({', '.join(['%s'] * len(names))}) RETURNING user_id",
                                      [Jsonb(v) if isinstance(v, (dict, list)) else v for v in data.values()]).fetchone()[0]
        except Exception as e:  # noqa: BLE001
            report.append(f"  ! {o.get('username'):<28} refused by today's rules ({str(e).splitlines()[0][:140]})")
            continue
        if photo:
            new = media.copy(photo, f"avatars/{new_id}/{Path(rel(photo) or 'x').name}")
            if new:
                conn.execute("UPDATE accounts SET profile_photo_path = %s WHERE user_id = %s", (new, new_id))
        created += 1
        report.append(f"  created {o.get('username'):<28} {pos} ({'board' if pos.startswith('BD') else 'management'})")
    report.insert(0, f"people: {len(old)} active old accounts, {matched} matched today ({filled} completed), {created} created")


def author_of(acc_conn, email: str) -> tuple[int, str]:
    r = acc_conn.execute("SELECT user_id, coalesce(full_name, firstname || ' ' || lastname) FROM accounts WHERE lower(email) = lower(%s)",
                         (email,)).fetchone()
    if not r:
        sys.exit(f"No account with e-mail {email}. Give --author with the publisher's e-mail.")
    return r[0], r[1]


def copy_rows(conn, table: str, key: str, media: Media, report: list[str], *, fixed: dict | None = None,
              image_cols: tuple[str, ...] = (), image_dir=None, key_sql: str | None = None, label: str | None = None) -> int:
    if not has_table(conn, "legacy_apex", table) or not has_table(conn, "public", table):
        return 0
    from psycopg.types.json import Jsonb
    pk = conn.execute("SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0] "
                      "WHERE i.indrelid = %s::regclass AND i.indisprimary", (f"public.{table}",)).fetchone()[0]
    now_cols = set(cols(conn, "public", table, insertable=True))
    common = [c for c in cols(conn, "legacy_apex", table) if c in now_cols and c != pk]
    k = key_sql or f"lower(t.{key}) = lower(o.{key})"
    todo = rows(conn, f"SELECT o.* FROM legacy_apex.{table} o WHERE NOT EXISTS (SELECT 1 FROM public.{table} t WHERE {k}) ORDER BY 1")
    refused = 0
    for o in todo:
        data = {c: o[c] for c in common if o[c] is not None}   # empty → today's default
        data.update(fixed or {})
        imgs = {c: data.pop(c, None) for c in image_cols}
        names = list(data)
        try:
            with conn.transaction():  # savepoint: a row today's rules refuse is reported and skipped, the rest goes on
                new_id = conn.execute(f"INSERT INTO {table} ({', '.join(names)}) VALUES ({', '.join(['%s'] * len(names))}) RETURNING {pk}",
                                      [Jsonb(v) if isinstance(v, (dict, list)) else v for v in data.values()]).fetchone()[0]
        except Exception as e:  # noqa: BLE001
            refused += 1
            report.append(f"  {label or table:<12} ! {o.get(key)}: refused by today's rules ({str(e).splitlines()[0][:140]})")
            continue
        for c, old_path in imgs.items():
            if old_path:
                new = media.copy(old_path, image_dir(new_id, Path(rel(old_path) or "x").name))
                if new:
                    conn.execute(f"UPDATE {table} SET {c} = %s WHERE {pk} = %s", (new, new_id))
        report.append(f"  {label or table:<12} + {o.get(key)}")
    skipped = conn.execute(f"SELECT count(*) FROM legacy_apex.{table}").fetchone()[0] - len(todo)
    report.append(f"{label or table}: {len(todo) - refused} brought in, {skipped} already here (same {key})"
                  + (f", {refused} refused (see !)" if refused else ""))
    return len(todo) - refused


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("export", type=Path, help="the unpacked psf-content-<date> folder")
    ap.add_argument("--apply", action="store_true", help="write (default: dry run, nothing is changed)")
    ap.add_argument("--author", default="williambu@psf.org.rw", help="e-mail of the publisher the old articles are credited to")
    ap.add_argument("--keep-legacy", action="store_true", help="keep the legacy_* copies after --apply (default: dropped)")
    a = ap.parse_args()
    if not (a.export / "media-clean").is_dir():
        sys.exit(f"{a.export}/media-clean is missing: run first  python3 tools/media_clean.py media media-clean  inside the export folder")
    values = env()
    media = Media(a.export, uploads_dir(values), a.apply)
    acc = connect(url_for("accounts", values))
    apx = connect(url_for("apex", values))
    report: list[str] = []
    for short, conn in (("accounts", acc), ("apex", apx)):
        if not has_table(conn, f"legacy_{short}", "accounts" if short == "accounts" else "articles"):
            with conn.transaction():
                n = load_legacy(conn, a.export, short)
            print(f"loaded legacy_{short} from the export folder ({n} tables)")
    author_id, author_name = author_of(acc, a.author)
    for name, conn, work in (
        ("psf_accounts", acc, lambda c: import_people(c, media, report)),
        ("psf_apex", apx, lambda c: (
            copy_rows(c, "articles", "slug", media, report, label="articles",
                      fixed={"author_user_id": author_id, "author_name_cached": author_name,
                             "category_id": (c.execute("SELECT category_id FROM article_categories WHERE slug = 'article'").fetchone() or [None])[0]},
                      image_cols=("featured_image_path",), image_dir=lambda i, f: f"articles/{i}/cover/{f}"),
            copy_rows(c, "partners", "name", media, report, image_cols=("logo_path",), image_dir=lambda i, f: f"partners/{i}/{f}",
                      key_sql="lower(t.name) = lower(o.name) OR t.slug = o.slug"),
            copy_rows(c, "site_announcements", "title_en", media, report, label="announcements",
                      image_cols=("icon_image_path", "background_image_path"), image_dir=lambda i, f: f"announcements/{i}/{f}"),
            copy_rows(c, "bc_sectors", "slug", media, report, label="bc_sectors"),
            copy_rows(c, "bc_venues", "slug", media, report, label="bc_venues", key_sql="t.slug = o.slug OR lower(t.name) = lower(o.name)"),
        )),
    ):
        try:
            with conn.transaction():
                work(conn)
                if not a.apply:
                    raise _DryRun()  # leaving the block with an exception rolls everything back
        except _DryRun:
            pass
        except Exception as e:  # noqa: BLE001
            print(f"\n{name}: STOPPED, nothing written to this database: {e}")
            return 1
    print("\n".join(report))
    print(f"\npictures: {media.copied} {'copied' if a.apply else 'to copy'} into {media.dst}"
          + (f", {len(media.missing)} not found in media-clean: {', '.join(media.missing[:6])}" if media.missing else ""))
    print("\nAPPLIED." if a.apply else "\nDRY RUN: nothing was changed. Run again with --apply.")
    if a.apply and not a.keep_legacy:
        acc.execute("DROP SCHEMA IF EXISTS legacy_accounts CASCADE")
        apx.execute("DROP SCHEMA IF EXISTS legacy_apex CASCADE")
        print("Temporary copies legacy_accounts / legacy_apex dropped (the export folder still has everything).")
    return 0


class _DryRun(Exception):
    pass


if __name__ == "__main__":
    sys.exit(main())
