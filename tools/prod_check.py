"""No "localhost" on the live website (GUIDE-026U).

    api/.venv/bin/python tools/prod_check.py            report: settings files + addresses saved inside the content
    api/.venv/bin/python tools/prod_check.py --fix      also rewrite the laptop addresses found in the databases
    api/.venv/bin/python tools/prod_check.py --env-only settings files only (used by deploy.sh before a build)

Where "localhost" can leak:
  1. settings: api/.env, web/.env.local, web-apex/.env.local (public addresses must be https://…psf.org.rw on the
     server; only the internal API_INTERNAL_URL / PUBLIC_REVALIDATE_URL / DATABASE_URL may point at 127.0.0.1)
  2. content typed or pasted on the laptop and moved with "db_move export/import": links and pictures saved as
     http://localhost:3001/…, http://localhost:8000/uploads/… inside articles, events, stories, menus…
--fix rewrites them: …:8000/uploads/… → /uploads/… · localhost:3001 → https://psf.org.rw · localhost:3000 →
https://accounts.psf.org.rw. Anything else with localhost is listed for you to correct by hand.
On the server "sudo psf data" runs it with --fix after every import; "sudo psf status" runs the report.
"""
from __future__ import annotations

import argparse
import asyncio
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
os.environ.setdefault("PSF_ENV_FILE", str(ROOT / "api" / ".env"))

LOCAL = re.compile(r"(?:https?:)?//(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::\d+)?", re.I)
INTERNAL_OK = {"API_INTERNAL_URL", "PUBLIC_REVALIDATE_URL", "DATABASE_URL", "APEX_DATABASE_URL", "DATABASE_URL_SYNC",
               "APEX_DATABASE_URL_SYNC", "AI_ENGINE_URL", "OLLAMA_URL", "AI_LLM_URL", "TRUSTED_PROXIES"}
SITE, ACCOUNTS = "https://psf.org.rw", "https://accounts.psf.org.rw"
REWRITES = [  # (postgres regex, replacement): order matters
    (r"https?://(localhost|127\.0\.0\.1)(:8000)?/uploads/", "/uploads/"),
    (r"https?://(localhost|127\.0\.0\.1):3001", SITE),
    (r"https?://(localhost|127\.0\.0\.1):3000", ACCOUNTS),
]


def env_files(production: bool) -> list[str]:
    bad = []
    for rel in ("api/.env", "web/.env.local", "web-apex/.env.local"):
        p = ROOT / rel
        if not p.exists():
            continue
        for n, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
            m = re.match(r"^\s*([A-Z0-9_]+)\s*=\s*(.*)$", line)
            if not m or m.group(1) in INTERNAL_OK or not LOCAL.search(m.group(2)):
                continue
            if production or m.group(1).startswith("NEXT_PUBLIC_"):
                bad.append(f"{rel}:{n} {m.group(1)}={m.group(2).strip()[:60]}")
    return bad


async def scan(fix: bool) -> list[str]:
    from sqlalchemy import text
    from app.db.engines import AccountsSession, ApexSession
    found = []
    for name, maker in (("psf_accounts", AccountsSession), ("psf_apex", ApexSession)):
        async with maker() as s:
            cols = (await s.execute(text(
                "SELECT c.table_name, c.column_name, c.data_type FROM information_schema.columns c "
                "JOIN information_schema.tables t ON t.table_name = c.table_name AND t.table_schema = c.table_schema "
                "WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE' "
                "AND c.data_type IN ('text', 'character varying', 'jsonb', 'json')"))).all()
            for table, col, typ in cols:
                if table in ("audit_logs", "login_attempts", "user_activity", "page_views", "access_changes"):
                    continue  # history: never rewritten
                q = f'SELECT count(*) FROM "{table}" WHERE "{col}"::text ~* :re'  # noqa: S608
                n = (await s.execute(text(q), {"re": r"//(localhost|127\.0\.0\.1|0\.0\.0\.0)(:[0-9]+)?"})).scalar_one()
                if not n:
                    continue
                if fix:
                    expr, params = f'"{col}"::text', {"re": r"//(localhost|127\.0\.0\.1)"}
                    for i, (pat, rep) in enumerate(REWRITES):
                        expr = f"regexp_replace({expr}, :p{i}, :r{i}, 'gi')"
                        params[f"p{i}"], params[f"r{i}"] = pat, rep
                    cast = "::jsonb" if typ == "jsonb" else "::json" if typ == "json" else ""
                    await s.execute(text(f'UPDATE "{table}" SET "{col}" = ({expr}){cast} WHERE "{col}"::text ~* :re'),  # noqa: S608
                                    params)
                    left = (await s.execute(text(q), {"re": r"//(localhost|127\.0\.0\.1|0\.0\.0\.0)(:[0-9]+)?"})).scalar_one()
                    found.append(f"{name}.{table}.{col}: {n} row(s) fixed" + (f", {left} still local (fix by hand)" if left else ""))
                else:
                    found.append(f"{name}.{table}.{col}: {n} row(s) with a laptop address")
            if fix:
                await s.commit()
    return found


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--fix", action="store_true")
    ap.add_argument("--env-only", action="store_true")
    a = ap.parse_args()
    from app.core.config import settings
    prod = settings.APP_ENV == "production"
    bad = env_files(prod)
    if prod:
        print("settings (production): " + ("OK" if not bad else "LOCAL ADDRESSES: fix them (sudo psf env) before building"))
    else:
        print(f"settings ({settings.APP_ENV}): local addresses are normal on the laptop" + (f" ({len(bad)})" if bad else ""))
    for b in bad:
        print("  ✗" if prod else "  ·", b)
    if not prod:
        bad = []
    if a.env_only:
        return 1 if bad else 0
    rows = asyncio.run(scan(a.fix))
    print("content: " + ("OK, no laptop address saved" if not rows else ""))
    for r in rows:
        print("  •", r)
    if rows and not a.fix:
        print("  → run again with --fix (on the server: sudo psf app api/.venv/bin/python tools/prod_check.py --fix)")
    unfixed = [r for r in rows if "still local" in r or "fixed" not in r]
    return 1 if bad or unfixed else 0


if __name__ == "__main__":
    sys.exit(main())
