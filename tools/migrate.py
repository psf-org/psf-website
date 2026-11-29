"""Apply the SQL migrations in api/migrations/{accounts,apex} that have not run yet, and remember them.

    api/.venv/bin/python tools/migrate.py status      # what has run, what is pending
    api/.venv/bin/python tools/migrate.py up          # run pending migrations, in order (adopts an existing database first)
    api/.venv/bin/python tools/migrate.py check       # exit 1 if anything is pending (deploy guard)
    api/.venv/bin/python tools/migrate.py adopt       # only record what an existing database already has, run nothing
    api/.venv/bin/python tools/migrate.py baseline accounts=042 apex=045   # manual override of `adopt`

Each database gets a table `schema_migrations` (file name, checksum, time, baseline flag).
- Empty database: built from 001 upwards.
- Database with tables but no records (made by hand with psql, or restored from an old dump): `adopt` looks for
  what each later migration creates, records everything up to the newest one it finds as already applied, and `up`
  runs the rest. Every migration after accounts 022 / apex 010 is safe to run again, so a wrong guess cannot break data.
- A file numbered at or below the baseline mark that is not recorded yet is recorded, never run.
`.down.sql` files are never run automatically.
Database URLs come from api/.env (DATABASE_URL_SYNC / DATABASE_URL, APEX_DATABASE_URL_SYNC / APEX_DATABASE_URL) or the environment.
"""
from __future__ import annotations

import hashlib
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MIG = ROOT / "api" / "migrations"
DBS = {"accounts": "DATABASE_URL_SYNC", "apex": "APEX_DATABASE_URL_SYNC"}
TRACK = """CREATE TABLE IF NOT EXISTS schema_migrations (
  filename text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now(), baseline boolean NOT NULL DEFAULT false)"""

# Newest first: (migration number, SQL that returns true when that migration's work is present).
PROBES = {
    "accounts": [
        ("044", "SELECT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_privileges_super_admin')"),
        ("043", "SELECT to_regclass('public.report_templates') IS NOT NULL AND to_regclass('public.idx_accounts_username') IS NULL"),
        ("042", "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'report_templates' AND column_name = 'period_types')"),
        ("041", "SELECT to_regclass('public.document_signatures') IS NOT NULL"),
        ("040", "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'accounts' AND column_name = 'staff_code')"),
        ("022", "SELECT to_regclass('public.sms_campaigns') IS NOT NULL"),
        ("002", "SELECT to_regclass('public.accounts') IS NOT NULL"),
    ],
    "apex": [
        ("048", "SELECT to_regclass('public.event_series') IS NOT NULL"),
        ("046", "SELECT to_regclass('public.success_stories') IS NOT NULL AND to_regclass('public.ix_events_series') IS NULL"),
        ("045", "SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_inbox_has_contact' AND pg_get_constraintdef(oid) LIKE '%<> ''contact''%')"),
        ("044", "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'ai_inquiries' AND column_name = 'auto_answer')"),
        ("043", "SELECT to_regclass('public.success_stories') IS NOT NULL"),
        ("042", "SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'trade_missions' AND column_name = 'visibility')"),
        ("041", "SELECT to_regclass('public.bc_profiles') IS NOT NULL"),
        ("010", "SELECT to_regclass('public.trade_missions') IS NOT NULL"),
    ],
}


def env() -> dict[str, str]:
    values = {}
    f = ROOT / "api" / ".env"
    if f.exists():
        for line in f.read_text().splitlines():
            m = re.match(r"\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$", line)
            if m and not line.lstrip().startswith("#"):
                values[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    values.update({k: v for k, v in os.environ.items() if k in DBS.values() or k in ("DATABASE_URL", "APEX_DATABASE_URL")})
    return values


def url_for(db: str, values: dict[str, str]) -> str:
    raw = values.get(DBS[db]) or values.get("DATABASE_URL" if db == "accounts" else "APEX_DATABASE_URL", "")
    if not raw:
        sys.exit(f"{DBS[db]} is not set in api/.env")
    return re.sub(r"^postgresql\+\w+://", "postgresql://", raw)


def files(db: str) -> list[Path]:
    return sorted(p for p in (MIG / db).glob("*.sql") if not p.name.endswith(".down.sql"))


def number(p: Path) -> str:
    return re.match(r"(\d+[a-z]?)", p.name).group(1)


def checksum(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()[:16]


def connect(url: str):
    try:
        import psycopg
    except ImportError:
        sys.exit("psycopg is missing: run with api/.venv/bin/python")
    try:
        return psycopg.connect(url, autocommit=True)
    except psycopg.OperationalError as e:
        sys.exit(f"Cannot reach the database ({url.split('@')[-1]}): {e}\nIs PostgreSQL running and api/.env correct?")


def applied(conn) -> dict[str, tuple[str, bool]]:
    conn.execute(TRACK)
    return {r[0]: (r[1], r[2]) for r in conn.execute("SELECT filename, checksum, baseline FROM schema_migrations").fetchall()}


def has_tables(conn) -> bool:
    n = conn.execute("SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name <> 'schema_migrations'").fetchone()[0]
    return n > 0


def record_upto(db: str, conn, last: str) -> int:
    n = 0
    for p in files(db):
        if number(p) <= last:
            conn.execute("INSERT INTO schema_migrations (filename, checksum, baseline) VALUES (%s, %s, true) ON CONFLICT DO NOTHING",
                         (p.name, checksum(p)))
            n += 1
    return n


def detect(db: str, conn) -> str | None:
    for num, sql in PROBES[db]:
        if conn.execute(sql).fetchone()[0]:
            return num
    return None


def adopt_one(db: str, conn) -> None:
    mark = detect(db, conn)
    if mark is None:
        sys.exit(f"[{db}] has tables but none this project knows. Is api/.env pointing at the right database?")
    n = record_upto(db, conn, mark)
    print(f"[{db}] existing database adopted: found the work of migrations up to {mark}; {n} files recorded as already applied")


def baseline_mark(conn) -> str | None:
    rows = conn.execute("SELECT filename FROM schema_migrations WHERE baseline").fetchall()
    marks = [number(Path(r[0])) for r in rows]
    return max(marks) if marks else None


def todo(db: str, conn) -> list[Path]:
    done = applied(conn)
    mark = baseline_mark(conn)
    return [p for p in files(db) if p.name not in done and not (mark and number(p) <= mark)]


def status(values) -> None:
    for db in DBS:
        with connect(url_for(db, values)) as conn:
            done = applied(conn)
            if not done and has_tables(conn):
                print(f"[{db}] existing database, not adopted yet (would adopt up to {detect(db, conn)}); `up` does it")
                continue
            left = todo(db, conn)
            changed = [p.name for p in files(db) if p.name in done and not done[p.name][1] and done[p.name][0] != checksum(p)]
            print(f"[{db}] {len(done)} recorded, {len(left)} pending")
            for p in left:
                print(f"    pending  {p.name}")
            for name in changed:
                print(f"    CHANGED  {name} (edited after it ran; check it)")


def up(values) -> None:
    for db in DBS:
        with connect(url_for(db, values)) as conn:
            done = applied(conn)
            if not done and has_tables(conn):
                adopt_one(db, conn)
                done = applied(conn)
            mark = baseline_mark(conn)
            for p in files(db):
                if p.name in done:
                    continue
                if mark and number(p) <= mark:
                    conn.execute("INSERT INTO schema_migrations (filename, checksum, baseline) VALUES (%s, %s, true) ON CONFLICT DO NOTHING",
                                 (p.name, checksum(p)))
                    print(f"[{db}] {p.name} is older than the baseline ({mark}); recorded, not run")
                    continue
                print(f"[{db}] applying {p.name} …", flush=True)
                try:
                    conn.execute(p.read_text(encoding="utf-8"))
                except Exception as e:  # noqa: BLE001 — stop at the first failure; later files depend on earlier ones
                    if conn.info.transaction_status:
                        conn.execute("ROLLBACK")
                    sys.exit(f"[{db}] {p.name} failed: {e}\nNothing after it ran. Fix the cause and run `up` again.")
                conn.execute("INSERT INTO schema_migrations (filename, checksum) VALUES (%s, %s)", (p.name, checksum(p)))
            print(f"[{db}] up to date")


def main() -> None:
    args = sys.argv[1:]
    if not args or args[0] in ("-h", "--help"):
        print(__doc__)
        return
    values = env()
    cmd = args[0]
    if cmd == "status":
        status(values)
    elif cmd == "up":
        up(values)
    elif cmd == "adopt":
        for db in DBS:
            with connect(url_for(db, values)) as conn:
                if applied(conn):
                    print(f"[{db}] already has migration records; nothing to adopt")
                elif not has_tables(conn):
                    print(f"[{db}] empty; `up` will build it from 001")
                else:
                    adopt_one(db, conn)
    elif cmd == "baseline":
        for mark in args[1:]:
            db, last = mark.split("=", 1)
            if db not in DBS:
                sys.exit(f"unknown database {db}")
            with connect(url_for(db, values)) as conn:
                applied(conn)
                print(f"[{db}] {record_upto(db, conn, last)} files up to {last} recorded as already applied")
    elif cmd == "check":
        left = 0
        for db in DBS:
            with connect(url_for(db, values)) as conn:
                if not applied(conn) and has_tables(conn):
                    print(f"[{db}] not adopted yet: run `up`")
                    left += 1
                    continue
                names = [p.name for p in todo(db, conn)]
                left += len(names)
                print(f"[{db}] {'up to date' if not names else 'pending: ' + ', '.join(names)}")
        sys.exit(1 if left else 0)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
