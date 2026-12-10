"""FORMER PSF leaders from tools/data/leaders-history.csv (GUIDE-029). Preview first; writes with --yes.

    api/.venv/bin/python tools/leaders_import.py              preview: what would be created / added / closed
    api/.venv/bin/python tools/leaders_import.py --yes        write it
    api/.venv/bin/python tools/leaders_import.py --file other.csv --yes

Only PAST mandates (a line with an end date). Current leaders are managed in Staff and are never changed here:
a line without an end date is ignored.

For each line (one past mandate):
  * the person is found by name (accents, case, hyphens and word order ignored; must be one person):
      - found, and that seat is still open in their history (they are leaving)  → their open mandate ends on that day
        (start, e-mail, phone, photo untouched). From that day they are off the pages, reachable by URL and the AI.
      - found, and the history already covers these dates for that seat          → nothing (already there)
      - found otherwise                                                           → the past mandate is added
      - not found → an ARCHIVED account is created (never on the pages, nobody can log in), plus the mandate.
        E-mail and phone are placeholders (…@people.psf.local, 250000000000): update them in Staff → (person).
  * bio: copied to the person only if their bio is empty.
  * one person per seat: two past mandates of a single seat (Board offices BD01–BD08, CEO, Deputy, Executive,
    Directors) may not overlap; the second one is refused and listed. Board Expert / Board Member are shared seats.
Lines with "?" or a date that is not YYYY-MM-DD are listed as "to complete" and skipped.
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


def tokens(s: str) -> frozenset:
    return frozenset(t for t in re.split(r"[^a-z0-9]+", fold(s)) if t)


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", ".", fold(s)).strip(".")


def defaults(pos: str) -> tuple[str, str]:
    """(department, role) for a position code."""
    if pos.startswith("BD"):
        return "DP08", "R07"
    if pos in ("PS01", "PSDC"):
        return "DP01", "R10"
    return "DP01", "R08"


def read(path: Path) -> list[dict]:
    lines = [ln for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip() and not ln.lstrip().startswith("#")]
    return [{k: (v or "").strip() for k, v in r.items() if k} for r in csv.DictReader(lines)]


def overlaps(a_from, a_to, b_from, b_to) -> bool:
    """Mandates [from, to): one may start the day the other ends."""
    a_to = a_to or date.max
    b_to = b_to or date.max
    return (a_from or date.min) < b_to and (b_from or date.min) < a_to


async def run(path: Path, yes: bool) -> int:
    from sqlalchemy import select, text
    from app.db.engines import AccountsSession
    from app.models import Account
    from app.services.leadership import is_single_seat
    from app.services.password import hash_password

    rows = read(path)
    todo, skipped, current = [], [], []
    for i, r in enumerate(rows, 1):
        who = f"{r.get('firstname')} {r.get('lastname')}"
        if not r.get("ended_on"):
            current.append(who)
            continue
        need = [r.get("firstname"), r.get("lastname"), r.get("position_code"), r.get("started_on"), r.get("ended_on")]
        if any(not v or "?" in v for v in need):
            skipped.append(f"  line {i}: {who} {r.get('position_code')} {r.get('started_on')}→{r.get('ended_on')}  "
                           f"(complete the '?')")
            continue
        try:
            r["_from"], r["_to"] = date.fromisoformat(r["started_on"]), date.fromisoformat(r["ended_on"])
        except ValueError:
            skipped.append(f"  line {i}: {who}: dates must be YYYY-MM-DD ({r['started_on']} / {r['ended_on']})")
            continue
        if r["_to"] < r["_from"]:
            skipped.append(f"  line {i}: {who}: ends before it starts")
            continue
        r["_line"] = i
        todo.append(r)

    async with AccountsSession() as s:
        pos_rows = (await s.execute(text(
            "SELECT position_code, position_name, metadata->>'leadership_tier' FROM positions"))).all()
        positions = {c: (n, t) for c, n, t in pos_rows}
        people = (await s.execute(select(Account))).scalars().all()
        usernames = {a.username for a in people}
        history = {}   # position_code → [(user_id, from, to, name)]
        for uid, code, f, t, fn, ln in (await s.execute(text(
                "SELECT t.user_id, t.position_code, t.started_at, t.ended_at, a.firstname, a.lastname "
                "FROM employment_timeline t JOIN accounts a USING (user_id)"))).all():
            history.setdefault(code, []).append([uid, f, t, f"{fn} {ln}"])
        created = added = closed = same = 0
        new_ids = iter(range(-1, -10000, -1))
        for r in todo:
            pos = r["position_code"].upper()
            who = f"{r['firstname']} {r['lastname']}"
            if pos not in positions:
                skipped.append(f"  line {r['_line']}: {who}: unknown position {pos} (see Admin → Positions)")
                continue
            single = is_single_seat(pos, positions[pos][1])
            want = tokens(f"{r['firstname']} {r['lastname']}")
            hits = [a for a in people if want and (want <= tokens(f"{a.firstname} {a.lastname}")
                                                   or tokens(f"{a.firstname} {a.lastname}") <= want)
                    and len(tokens(f"{a.firstname} {a.lastname}")) >= 2]
            if len(hits) > 1:
                skipped.append(f"  line {r['_line']}: {who}: {len(hits)} accounts match "
                               f"({', '.join(a.username for a in hits)}); write the full name as in Staff")
                continue
            acc = hits[0] if hits else None
            uid = acc.user_id if acc is not None else None
            mine = [h for h in history.get(pos, []) if uid is not None and h[0] == uid]
            open_row = next((h for h in mine if h[2] is None), None)
            if open_row is not None:
                if open_row[1] and r["_to"] < open_row[1]:
                    skipped.append(f"  line {r['_line']}: {who}: end {r['_to']} is before their mandate start "
                                   f"{open_row[1]}")
                    continue
                print(f"  - {who}: {pos} mandate (since {open_row[1]}) ends {r['_to']}: off the pages from that day")
                if yes:
                    await s.execute(text(
                        "UPDATE employment_timeline SET ended_at = :t, change_reason = 'other' "
                        "WHERE user_id = :u AND position_code = :p AND ended_at IS NULL"),
                        {"t": r["_to"], "u": uid, "p": pos})
                open_row[2] = r["_to"]
                closed += 1
                continue
            if any(overlaps(r["_from"], r["_to"], h[1], h[2]) for h in mine):
                same += 1
                continue
            if single:
                clash = [h for h in history.get(pos, []) if h[0] != uid and h[2] is not None
                         and overlaps(r["_from"], r["_to"], h[1], h[2])]
                if clash:
                    c = clash[0]
                    skipped.append(f"  line {r['_line']}: {who}: {pos} {r['_from']}→{r['_to']} overlaps {c[3]} "
                                   f"({c[1]}→{c[2]}): one person per seat; fix the dates")
                    continue
                now = [h for h in history.get(pos, []) if h[0] != uid and h[2] is None and h[1]
                       and h[1] < r["_to"]]
                for h in now:
                    print(f"    note: {h[3]} (current {pos}) has a start date {h[1]} before {r['_to']}: "
                          f"check it in Staff → {h[3]} → History")
            if acc is None:
                base = slug(who) or "leader"
                uname, n = base, 2
                while uname in usernames:
                    uname, n = f"{base}{n}", n + 1
                usernames.add(uname)
                dept, role = defaults(pos)
                print(f"  + new former person: {who} ({uname})")
                if yes:
                    acc = Account(username=uname, firstname=r["firstname"], lastname=r["lastname"].upper(),
                                  telephone="250000000000", email=f"{uname}@people.psf.local", role_code=role,
                                  status="archived", password_hash=hash_password(secrets.token_urlsafe(32)),
                                  must_change_password=False, is_public_visible=False, ai_indexable=True,
                                  biography=r.get("bio") or None)
                    s.add(acc)
                    await s.flush()
                    uid = acc.user_id
                else:
                    from types import SimpleNamespace
                    uid = next(new_ids)
                    acc = SimpleNamespace(user_id=uid, firstname=r["firstname"], lastname=r["lastname"], biography=None)
                people.append(acc)
                created += 1
            elif r.get("bio") and not (acc.biography or "").strip():
                print(f"    bio added for {who}")
                if yes:
                    acc.biography = r["bio"]
            dept, role = defaults(pos)
            print(f"    + {who}: {pos} {positions[pos][0]} {r['_from']} → {r['_to']}")
            if yes:
                await s.execute(text(
                    "INSERT INTO employment_timeline (user_id, position_code, department_code, role_code, started_at, "
                    "ended_at, change_reason, is_visible_on_profile, notes, created_at) "
                    "VALUES (:u, :p, :d, :r, :f, :t, 'other', true, :n, now())"),
                    {"u": uid, "p": pos, "d": dept, "r": role, "f": r["_from"], "t": r["_to"],
                     "n": r.get("title") or None})
            history.setdefault(pos, []).append([uid, r["_from"], r["_to"], who])
            added += 1
        if yes:
            await s.commit()
    print(f"\n{created} new former people, {added} past mandates added, {closed} current mandates ended, "
          f"{same} already in the history" + ("" if yes else "  (preview: nothing written; add --yes)"))
    if current:
        print(f"Not touched (no end date = current, managed in Staff): {', '.join(current)}")
    if skipped:
        print(f"\nTo fix in {path.name} ({len(skipped)}):")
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
