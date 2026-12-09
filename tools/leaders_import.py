"""Current and former PSF leaders from tools/data/leaders-history.csv (GUIDE-029). Preview first; writes with --yes.

    api/.venv/bin/python tools/leaders_import.py              preview: what would be created / added
    api/.venv/bin/python tools/leaders_import.py --yes        write it
    api/.venv/bin/python tools/leaders_import.py --file other.csv --yes

For each line (one mandate):
  * the person is found by first + last name (accents and case ignored), otherwise created:
      - still serving (no end date)  → active account, public, that position (no password: nobody can log in)
      - only past mandates           → archived account (never on the current pages), public as a former leader
    E-mail and phone are placeholders (…@people.psf.local, 250000000000): update them, the photo and the bio in
    Staff → (person). Existing people are never renamed and their e-mail/phone/photo are never touched.
  * the mandate becomes an employment-timeline line (started_on → ended_on) unless that exact line exists.
  * someone still serving whose account has no position gets this one.
Former leaders are NOT listed on the website pages. They are reachable only by their own URL
(/leadership/<username>, marked "No longer at PSF" with the years) and through the assistant, which says who held a
seat and until when. Lines with "?" are listed as "to complete" and skipped.
"""
from __future__ import annotations

import argparse
import asyncio
import csv
import os
import re
import secrets
import sys
import unicodedata
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "api"))
os.environ.setdefault("PSF_ENV_FILE", str(ROOT / "api" / ".env"))
DEFAULT_FILE = ROOT / "tools" / "data" / "leaders-history.csv"


def fold(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s or "") if not unicodedata.combining(c)).lower().strip()


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", ".", fold(s)).strip(".")


def defaults(pos: str) -> tuple[str, str]:
    """(department, role) for a position code."""
    if pos.startswith("BD"):
        return "DP08", "R07"
    if pos in ("PS01", "PSDC"):
        return "DP01", "R10"
    if pos == "DR04":
        return "DP02", "R08"
    return "DP01", "R08"


def read(path: Path) -> list[dict]:
    lines = [ln for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip() and not ln.lstrip().startswith("#")]
    return [{k: (v or "").strip() for k, v in r.items()} for r in csv.DictReader(lines)]


async def run(path: Path, yes: bool) -> int:
    from sqlalchemy import select, text
    from app.db.engines import AccountsSession
    from app.models import Account
    from app.services.password import hash_password

    rows = read(path)
    todo, skipped = [], []
    for i, r in enumerate(rows, 1):
        need = [r.get("firstname"), r.get("lastname"), r.get("position_code"), r.get("started_on")]
        if any(not v or "?" in v for v in need) or "?" in (r.get("ended_on") or ""):
            skipped.append(f"  line {i}: {r.get('firstname')} {r.get('lastname')} {r.get('position_code')} "
                           f"{r.get('started_on')}→{r.get('ended_on') or 'now'}  (complete the '?' to import)")
            continue
        try:
            r["_from"] = date.fromisoformat(r["started_on"])
            r["_to"] = date.fromisoformat(r["ended_on"]) if r.get("ended_on") else None
        except ValueError:
            skipped.append(f"  line {i}: bad date {r['started_on']} / {r.get('ended_on')} (use YYYY-MM-DD)")
            continue
        todo.append(r)

    current = {(fold(r["firstname"]), fold(r["lastname"])) for r in todo if r["_to"] is None}
    async with AccountsSession() as s:
        positions = set((await s.execute(text("SELECT position_code FROM positions"))).scalars().all())
        people = (await s.execute(select(Account))).scalars().all()
        by_name = {(fold(a.firstname), fold(a.lastname)): a for a in people}
        usernames = {a.username for a in people}
        created = added = assigned = 0
        for r in todo:
            pos = r["position_code"].upper()
            if pos not in positions:
                skipped.append(f"  {r['firstname']} {r['lastname']}: unknown position {pos} (see Admin → Positions)")
                continue
            key = (fold(r["firstname"]), fold(r["lastname"]))
            acc = by_name.get(key)
            dept, role = defaults(pos)
            if acc is None:
                serving = key in current
                base = slug(f"{r['firstname']} {r['lastname']}") or "leader"
                uname, n = base, 2
                while uname in usernames:
                    uname, n = f"{base}{n}", n + 1
                usernames.add(uname)
                print(f"  + new {'active' if serving else 'former'} person: {r['firstname']} {r['lastname']} ({uname})")
                if yes:
                    acc = Account(username=uname, firstname=r["firstname"], lastname=r["lastname"].upper(),
                                  telephone="250000000000", email=f"{uname}@people.psf.local", role_code=role,
                                  status="active" if serving else "archived",
                                  password_hash=hash_password(secrets.token_urlsafe(32)), must_change_password=False,
                                  is_public_visible=True, ai_indexable=True,
                                  position_code=pos if serving else None, department_code=dept if serving else None)
                    s.add(acc)
                    await s.flush()
                else:   # preview: remember the person so their next lines are not counted as new people
                    from types import SimpleNamespace
                    acc = SimpleNamespace(user_id=None, firstname=r["firstname"], lastname=r["lastname"],
                                          position_code=pos if serving else None, department_code=None)
                by_name[key] = acc
                created += 1
            elif r["_to"] is None and not acc.position_code:
                print(f"  ~ {acc.firstname} {acc.lastname}: position set to {pos}")
                if yes:
                    acc.position_code, acc.department_code = pos, acc.department_code or dept
                assigned += 1
            uid = acc.user_id if acc is not None else None
            exists = uid is not None and (await s.execute(text(
                "SELECT 1 FROM employment_timeline WHERE user_id = :u AND position_code = :p AND started_at = :f"),
                {"u": uid, "p": pos, "f": r["_from"]})).first()
            if exists:
                continue
            title = r.get("title") or None
            print(f"    mandate {pos} {r['_from']} → {r['_to'] or 'now'}" + (f"  ({title})" if title else ""))
            if yes and uid is not None:
                await s.execute(text(
                    "INSERT INTO employment_timeline (user_id, position_code, department_code, role_code, started_at, ended_at, "
                    "change_reason, is_visible_on_profile, notes, created_at) VALUES (:u, :p, :d, :r, :f, :t, :c, true, :n, now())"),
                    {"u": uid, "p": pos, "d": dept, "r": role, "f": r["_from"], "t": r["_to"],
                     "c": "contract_end" if r["_to"] else "hired", "n": title})
            added += 1
        if yes:
            await s.commit()
    print(f"\n{created} new people, {added} mandates, {assigned} positions set" + ("" if yes else "  (preview: nothing written; add --yes)"))
    if skipped:
        print(f"\nTo complete in {path.name} ({len(skipped)}):")
        print("\n".join(skipped))
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--file", default=str(DEFAULT_FILE))
    ap.add_argument("--yes", action="store_true")
    a = ap.parse_args()
    return asyncio.run(run(Path(a.file), a.yes))


if __name__ == "__main__":
    sys.exit(main())
