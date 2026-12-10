import re
from datetime import date

from sqlalchemy import select, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Account, Position, Department, EmploymentTimeline
from app.services.timeline_text import reason_label

BOARD_ROLE = "R07"  # board_member

# Leadership sections, in page order. A position joins a section through
# positions.metadata.leadership_tier (set in Admin → Positions, seeded by migration 042).
TIERS = (
    ("ceo", "Chief Executive Officer"),
    ("deputy", "Deputy Chief Executive Officer"),
    ("executive", "Executive Office"),
    ("director", "Directors"),
    ("senior", "Senior Management"),
)
SINGLE_SEAT_TIERS = {"ceo"}

# Used only when no position carries a tier yet (database before migration 042).
FALLBACK_TIERS = {
    "PS01": ("ceo", 1),
    "PS03": ("executive", 1), "PS02": ("executive", 2),
    "PS09": ("director", 1), "PS08": ("director", 2), "PS11": ("director", 3), "PS10": ("director", 4), "PS15": ("director", 5),
    "PS05": ("director", 8), "PS06": ("director", 9),
    "PS04": ("senior", 1), "PS19": ("senior", 2), "PS30": ("senior", 3), "PS22": ("senior", 4), "PS33": ("senior", 5), "PS102": ("senior", 6),
}
OFFICIAL_EMAIL_DOMAIN = "@psf.org.rw"
# GUIDE-024: on the Staff tab only Heads of Clusters and Regional Managers show by default; HR can show or hide anyone
# (Staff → person → HR record → Public profile).
# GUIDE-025 e-mail rules:
#   Board, CEO, Deputy CEO (and the Executive Office) → "contact the Secretariat" (SECRETARIAT_EMAIL), never their own;
#   Directors and Senior Management                  → no address; visitors use "Request e-mail" (goes to the Inbox);
#   other staff                                      → office e-mail behind "Show e-mail" (HR can hide it per person).
DEFAULT_STAFF_SUBGROUPS = {"head_of_clusters", "regional_managers"}
SECRETARIAT_EMAIL = "secretariat@psf.org.rw"
SECRETARIAT_TIERS = {"ceo", "deputy", "executive"}


# GUIDE-029 (SMS-Leader-Fix): one person per seat at a time. A seat is single when it is a Board office (BD01–BD08,
# BD11) or a CEO / Deputy / Executive / Director position. Board Expert (BD09), Board Member (BD10), Senior Management
# and staff positions are shared by several people.
SHARED_BOARD_SEATS = {"BD09", "BD10"}
SINGLE_SEAT_TIER_KEYS = {"ceo", "deputy", "executive", "director"}
LEADER_TIER_KEYS = SINGLE_SEAT_TIER_KEYS            # former Senior Managers are not published as "former leaders"


def is_single_seat(position_code: str | None, tier: str | None) -> bool:
    code = position_code or ""
    if code.startswith("BD"):
        return code not in SHARED_BOARD_SEATS
    return tier in SINGLE_SEAT_TIER_KEYS


_TITLE_WORDS = re.compile(r"\b(director|chair|chairperson|officer|executive|vice|member|expert|secretary|ceo|head)\b", re.I)


def clean_title(text: str | None) -> tuple[str, bool]:
    """'history 2026-11: Acting Chief Executive Officer' → ('Chief Executive Officer', True). 'Former …' dropped:
    Former / Acting are shown as labels next to the one position name."""
    t = re.sub(r"^[a-z ]*\d{4}-\d{2}:\s*", "", (text or "").strip(), flags=re.I)
    acting = bool(re.search(r"\b(acting|ag\.|a\.i\.|interim)\b", t, flags=re.I))
    t = re.sub(r"^(former|formal|previous|acting|ag\.|interim)\s+", "", t, flags=re.I).strip()
    t = re.sub(r"\s*\((may|jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)[^)]*\)$", "", t, flags=re.I).strip()
    return t, acting


async def _seat_rows(db: AsyncSession, user_ids: list[int]) -> tuple[dict, dict]:
    """(user_id, position_code) → start of the open mandate, and → latest end date (visible history rows only)."""
    if not user_ids:
        return {}, {}
    rows = (await db.execute(
        select(EmploymentTimeline.user_id, EmploymentTimeline.position_code, EmploymentTimeline.started_at,
               EmploymentTimeline.ended_at)
        .where(EmploymentTimeline.user_id.in_(user_ids))
    )).all()
    open_start, last_end = {}, {}
    for uid, code, start, end in rows:
        k = (uid, code)
        if end is None:
            if start and (k not in open_start or start > open_start[k]):
                open_start[k] = start
            elif k not in open_start:
                open_start[k] = None
        elif k not in last_end or end > last_end[k]:
            last_end[k] = end
    return open_start, last_end


def _apply_seat_rules(people: list[dict], open_start: dict, last_end: dict) -> tuple[list[dict], list[dict]]:
    """Returns (people still holding their seat, people who left it).
    - a mandate with an end date in the past and no open mandate for the same seat → left (not listed);
    - two holders of one single seat → the most recent start wins; the other one left on that day."""
    today = date.today()
    kept, gone = [], []
    for p in people:
        k = (p["user_id"], p["position_code"])
        p["_seat_start"] = (open_start.get(k) or (date.fromisoformat(p["_join"]) if p.get("_join") else None))
        if p["position_code"] and k not in open_start and k in last_end and last_end[k] <= today:
            gone.append({**p, "_left": last_end[k]})
        else:
            kept.append(p)
    by_seat: dict[str, list[dict]] = {}
    for p in kept:
        if is_single_seat(p["position_code"], p["leadership_tier"]) and (
                p["role_code"] == BOARD_ROLE or p["show_on_board"] or p["leadership_tier"]):
            by_seat.setdefault(p["position_code"], []).append(p)
    for holders in by_seat.values():
        if len(holders) < 2:
            continue
        holders.sort(key=lambda x: (x["_seat_start"] or date.min, x["user_id"]), reverse=True)
        for old in holders[1:]:
            old["_left"] = holders[0]["_seat_start"]
            gone.append(old)
            kept.remove(old)
    return kept, gone


def _meta(acc: Account) -> dict:
    m = acc.extra_metadata
    return m if isinstance(m, dict) else {}


def _person(acc: Account, pos: Position | None, dept: Department | None) -> dict:
    meta = _meta(acc)
    socials = meta.get("socials") if isinstance(meta.get("socials"), dict) else {}
    override = (meta.get("title_override") or "").strip() or None
    position_name = pos.position_name if pos else None
    return {
        "user_id": acc.user_id,
        "username": acc.username,
        "name": f"{acc.firstname} {acc.lastname}",
        "title": override or position_name or "—",
        "title_override": override,
        "is_acting": bool(override),
        "position_code": acc.position_code,
        "position_name": position_name,
        "position_level": pos.hierarchy_level if pos else 99,
        "position_order": pos.display_order if pos else 0,
        "leadership_tier": pos.leadership_tier if pos else None,
        "leadership_order": pos.leadership_order if pos else 0,
        "department": dept.department_name if dept else None,
        "department_code": acc.department_code,
        "department_acronym": dept.department_acronym if dept else None,
        "department_order": dept.display_order if dept else 999,
        "role_code": acc.role_code,
        "photo": acc.profile_photo_path,
        "bio": acc.biography or None,
        "_join": acc.join_date.isoformat() if acc.join_date else "",   # internal only (seat order), never published
        "socials": {
            "linkedin": socials.get("linkedin") or meta.get("linkedin"),
            "twitter": socials.get("twitter") or meta.get("twitter"),
            # GUIDE-025: staff e-mail shown on click unless HR ticked "Hide the e-mail" (leaders: removed below).
            "office_email": (socials.get("office_email")
                             or (acc.email if str(acc.email or "").lower().endswith(OFFICIAL_EMAIL_DOMAIN) else None))
            if not meta.get("hide_email_public") else None,
        },
        "allow_email_request": meta.get("allow_email_request", True) is not False,
        "staff_page": meta.get("public_staff_page") or "auto",           # auto | show | hide
        "show_on_board": bool(meta.get("show_on_board")),
        "show_in_senior_management": bool(meta.get("show_in_senior_management")),
    }


async def _public_rows(db: AsyncSession):
    """Every account that may appear publicly: active + is_public_visible.
    This is the single source of truth — a resigned person with
    is_public_visible=False is excluded here, so they vanish from all pages."""
    return (
        await db.execute(
            select(Account, Position, Department)
            .outerjoin(Position, Position.position_code == Account.position_code)
            .outerjoin(
                Department, Department.department_code == Account.department_code
            )
            .where(
                and_(
                    Account.is_public_visible == True,  # noqa: E712
                    Account.status == "active",
                )
            )
        )
    ).all()


async def _current_people(db: AsyncSession) -> tuple[list[dict], list[dict]]:
    people = [_person(a, p, d) for (a, p, d) in await _public_rows(db)]
    tiers_configured = (await db.execute(
        select(Position.position_code).where(Position.extra_metadata.has_key("leadership_tier")).limit(1)
    )).first() is not None
    if not tiers_configured:
        for p in people:
            tier, order = FALLBACK_TIERS.get(p["position_code"] or "", (None, 0))
            p["leadership_tier"], p["leadership_order"] = tier, order
    open_start, last_end = await _seat_rows(db, [p["user_id"] for p in people])
    return _apply_seat_rules(people, open_start, last_end)


async def get_leadership(db: AsyncSession) -> dict:
    people, _left = await _current_people(db)

    # ---------------- BOARD ----------------
    # Board = role R07, or explicitly flagged show_on_board.
    board = [p for p in people if p["role_code"] == BOARD_ROLE or p["show_on_board"]]
    board.sort(key=lambda x: (x["position_level"], x["position_order"], x["name"]))
    board_ids = {p["user_id"] for p in board}

    # ------------- MANAGEMENT --------------
    def _rank(p):
        return (p["leadership_order"], p["position_level"], p["position_order"], p["name"])

    tiers, seated = [], set()
    for key, label in TIERS:
        members = [
            p for p in people
            if p["user_id"] not in board_ids
            and (p["leadership_tier"] == key or (key == "senior" and p["show_in_senior_management"] and not p["leadership_tier"]))
        ]
        seated |= {p["user_id"] for p in members}
        if key in SINGLE_SEAT_TIERS and len(members) > 1:
            # Two public holders of the CEO seat with different position codes: the most recent appointment wins.
            members = [max(members, key=lambda x: x.get("_seat_start") or date.min)]
        members.sort(key=_rank)
        tiers.append({"key": key, "label": label, "people": members})
    by_tier = {t["key"]: t["people"] for t in tiers}
    mgmt_ids = {p["user_id"] for t in tiers for p in t["people"]}
    filled = len(mgmt_ids) - len(by_tier["senior"])
    mgmt_ids |= seated  # an outgoing holder of a single seat is not listed again under staff

    def _slots(group):
        return [{"position_code": p["position_code"], "position_name": p["position_name"], "holder": p} for p in group]

    # "rows"/"extra" keep the earlier response shape for older page code.
    mgmt_rows = [
        {"row": 1, "slots": _slots(by_tier["ceo"])},
        {"row": 2, "slots": _slots(by_tier["deputy"] + by_tier["executive"])},
        {"row": 3, "slots": _slots(by_tier["director"])},
    ]
    extra_mgmt = by_tier["senior"]

    # ---------------- STAFF (grouped by department → subgroups) ----------------
    def subgroup_of(p):
        name = (p.get("position_name") or "").lower()
        if "head" in name and "cluster" in name:
            return ("head_of_clusters", "Head of Clusters", 1)
        if ("regional" in name and "manager" in name) or "city coordinator" in name:
            return ("regional_managers", "Regional Managers", 2)
        if "district manager" in name:
            return ("district_managers", "District Managers", 3)
        return ("team_members", "Team Members", 4)

    def on_staff_page(p):
        if p["staff_page"] == "show":
            return True
        if p["staff_page"] == "hide":
            return False
        return subgroup_of(p)[0] in DEFAULT_STAFF_SUBGROUPS

    staff = [
        p
        for p in people
        if p["user_id"] not in board_ids
        and p["user_id"] not in mgmt_ids
        and p["role_code"] != BOARD_ROLE
        and on_staff_page(p)
    ]

    depts = {}
    for p in staff:
        dept_key = p.get("department") or "PSF Secretariat"
        d = depts.setdefault(
            dept_key,
            {
                "department": dept_key,
                "order": p.get("department_order", 999),
                "subgroups": {},
            },
        )
        sk, slabel, sorder = subgroup_of(p)
        sg = d["subgroups"].setdefault(
            sk, {"key": sk, "label": slabel, "order": sorder, "people": []}
        )
        sg["people"].append(p)

    staff_groups = []
    for d in sorted(depts.values(), key=lambda x: (x["order"], x["department"])):
        subgroups = sorted(d["subgroups"].values(), key=lambda s: s["order"])
        for sg in subgroups:
            sg["people"].sort(
                key=lambda x: (x["position_level"], x["position_order"], x["name"])
            )
        staff_groups.append({"department": d["department"], "subgroups": subgroups})

    top = board_ids | {p["user_id"] for t in tiers if t["key"] in SECRETARIAT_TIERS for p in t["people"]}
    leaders = board_ids | {p["user_id"] for t in tiers for p in t["people"]}
    for p in people:
        p.pop("_join", None)
        p.pop("_seat_start", None)
        p["is_leader"] = p["user_id"] in leaders
        p["contact_email"] = SECRETARIAT_EMAIL if p["user_id"] in top else None
        if p["is_leader"]:
            p["socials"]["office_email"] = None          # leaders: never a personal box on the website
        p["email_mode"] = ("secretariat" if p["contact_email"] else "show" if p["socials"]["office_email"]
                           else "request" if p["allow_email_request"] else "none")
    # GUIDE-029 fixes: former leaders are NOT listed on the website pages. They are reachable only by their own
    # /leadership/<username> URL and through the assistant (get_former / get_public_person).
    return {
        "board": board,
        "management": {"tiers": tiers, "rows": mgmt_rows, "extra": extra_mgmt, "filled": filled},
        "secretariat_email": SECRETARIAT_EMAIL,
        "staff": {"groups": staff_groups, "total": len(staff)},
        "counts": {
            "board": len(board),
            "management": filled + len(extra_mgmt),
            "staff": len(staff),
        },
    }


async def get_former(db: AsyncSession) -> dict:
    """GUIDE-029: past mandates of Board members, CEOs, Deputy CEOs, Executive Office and Directors. Never listed on
    the website pages: only the person's own /leadership/<username> URL and the assistant use this.
    - a history row with an end date, or
    - a holder replaced in a single seat by someone more recent (end = the successor's start).
    Title = the position's name (one name for everyone who held the seat); "acting" is a separate flag.
    HR hides one mandate with "Show on profile" off in the history. Newest end first. Never e-mails or phones."""
    rows = (await db.execute(
        select(EmploymentTimeline, Account, Position)
        .join(Account, Account.user_id == EmploymentTimeline.user_id)
        .outerjoin(Position, Position.position_code == EmploymentTimeline.position_code)
        .where(EmploymentTimeline.ended_at.is_not(None),
               EmploymentTimeline.is_visible_on_profile == True,  # noqa: E712
               Account.status.in_(("active", "inactive", "archived")),
               or_(EmploymentTimeline.position_code.like("BD%"), Position.extra_metadata.has_key("leadership_tier")))
    )).all()
    current, left = await _current_people(db)
    holding = {(p["user_id"], p["position_code"]) for p in current}
    today = date.today()
    seen: dict[tuple, dict] = {}

    def add(uid, acc, pos, code, start, end, notes, acting_hint=False):
        tier = pos.leadership_tier if pos else None
        if not (code or "").startswith("BD") and tier not in LEADER_TIER_KEYS:
            return
        if (uid, code) in holding and end and end > today:
            return
        override = (_meta(acc).get("title_override") or "") if acc.position_code == code else ""
        title, acting = None, False
        for cand in (override, notes):          # a real title written for this mandate wins over the seat's name
            t, a = clean_title(cand)
            acting = acting or a
            if title is None and t and len(t) <= 80 and _TITLE_WORDS.search(t):
                title = t
        title = title or (pos.position_name if pos else None) or "—"
        item = {"name": f"{acc.firstname} {acc.lastname}", "title": title, "acting": acting or acting_hint,
                "position_code": code, "tier": "board" if (code or "").startswith("BD") else tier,
                "from": start.isoformat() if start else None, "to": end.isoformat() if end else None,
                "photo": acc.profile_photo_path, "bio": acc.biography or None,
                "username": acc.username, "user_id": uid}
        k = (uid, code, item["to"])
        if k not in seen:
            seen[k] = item

    for t, acc, pos in rows:
        if (t.user_id, t.position_code) in holding:
            continue                       # back in (or still in) that seat: not "former" for it
        add(t.user_id, acc, pos, t.position_code, t.started_at, t.ended_at, t.notes)
    if left:
        accs = {a.user_id: (a, p) for a, p in (await db.execute(
            select(Account, Position).outerjoin(Position, Position.position_code == Account.position_code)
            .where(Account.user_id.in_([x["user_id"] for x in left])))).all()}
        for x in left:
            a, p = accs.get(x["user_id"], (None, None))
            if a is not None and x.get("_left"):
                add(x["user_id"], a, p, x["position_code"], x.get("_seat_start"), x["_left"],
                    x.get("title_override"), bool(x.get("is_acting")))
    items = sorted(seen.values(), key=lambda i: i["to"] or "", reverse=True)
    return {"board": [i for i in items if i["tier"] == "board"], "management": [i for i in items if i["tier"] != "board"]}


async def get_public_person(db: AsyncSession, username: str) -> dict | None:
    row = (
        await db.execute(
            select(Account, Position, Department)
            .outerjoin(Position, Position.position_code == Account.position_code)
            .outerjoin(
                Department, Department.department_code == Account.department_code
            )
            .where(
                and_(
                    Account.username == username,
                    Account.status.in_(("active", "inactive", "archived")),   # former leaders: profile URL only
                )
            )
        )
    ).first()
    if not row:
        return None

    acc, pos, dept = row
    listing = await get_leadership(db) if (acc.status == "active" and acc.is_public_visible) else {
        "board": [], "management": {"tiers": []}, "staff": {"groups": []}}
    listed = {p["user_id"]: p for p in listing["board"]}
    for t in listing["management"]["tiers"]:
        listed.update({p["user_id"]: p for p in t["people"]})
    for g in listing["staff"]["groups"]:
        for sg in g["subgroups"]:
            listed.update({p["user_id"]: p for p in sg["people"]})
    former = await get_former(db)
    mine = [f for f in former["board"] + former["management"] if f["user_id"] == acc.user_id]
    roles = [{"title": f["title"], "acting": f["acting"], "from": f["from"], "to": f["to"]} for f in mine]
    if acc.user_id in listed:
        person = {**listed[acc.user_id], "former": False, "former_roles": roles}
    else:
        # GUIDE-029 fixes: a former Board member / CEO / Director is not on any page, but the profile URL works.
        if not mine:
            return None      # not public (GUIDE-024: team members are off the website unless HR shows them)
        last = mine[0]
        person = _person(acc, pos, dept)
        person.pop("_join", None)
        person.update({
            "title": last["title"], "title_override": None, "is_acting": last["acting"],
            "department": None, "former": True, "former_roles": roles,
            "is_leader": True, "contact_email": None, "allow_email_request": False, "email_mode": "none",
        })
        person["socials"]["office_email"] = None

    # Full history — current + past seats — newest first.
    tl_rows = (
        await db.execute(
            select(EmploymentTimeline, Position, Department)
            .outerjoin(
                Position, Position.position_code == EmploymentTimeline.position_code
            )
            .outerjoin(
                Department,
                Department.department_code == EmploymentTimeline.department_code,
            )
            .where(
                EmploymentTimeline.user_id == acc.user_id,
                EmploymentTimeline.is_visible_on_profile == True,  # noqa: E712
            )
            .order_by(EmploymentTimeline.started_at.desc())
            .limit(10)
        )
    ).all()

    def _leader_seat(t, p):
        return (t.position_code or "").startswith("BD") or (p is not None and p.leadership_tier in LEADER_TIER_KEYS)

    def _years(t):
        a = t.started_at.year if t.started_at else None
        b = t.ended_at.year if t.ended_at else None
        return None if not a else (f"{a} – {b}" if b and b != a else f"{a}" if b else f"since {a}")

    # GUIDE-029: Board / CEO / Director mandates show "Former" or "Current" and their years (one title per seat);
    # other staff keep the plain journey labels and no years of service.
    person["timeline"] = [
        {
            "position": (p.position_name if p else None),
            "department": (d.department_name if d else None),
            "reason_label": (("Former" if t.ended_at else "Current") if _leader_seat(t, p)
                             else reason_label(t.change_reason)),
            "years": _years(t) if _leader_seat(t, p) else None,
            "notes": None if _leader_seat(t, p) else t.notes,
            "is_current": t.ended_at is None,
        }
        for (t, p, d) in tl_rows
    ]

    return person
