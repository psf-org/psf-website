from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Account, Position, Department, EmploymentTimeline
from app.services.timeline_text import reason_label

# ===========================================================================
# TIER DEFINITION
# ---------------------------------------------------------------------------
# Placement is driven primarily by POSITION (the management slots below),
# with role as a fallback signal. This avoids the "role decides everything"
# fragility that let two people land on one seat.
# ===========================================================================

BOARD_ROLE = "R07"  # board_member
MANAGEMENT_ROLES = ("R06", "R08", "R10")  # executive_level, senior_manager, ceo_office

# Canonical management layout. Row 1 = CEO, Row 2 = Executive Office (2),
# Row 3 = Directors (exactly 5). If your DB uses different codes, change HERE.
MANAGEMENT_SLOTS = [
    {"row": 1, "codes": ["PS01"]},  # CEO
    {"row": 2, "codes": ["PS03", "PS02"]},  # Executive Office (COO, CAO)
    {"row": 3, "codes": ["PS09", "PS08", "PS11", "PS10", "PS15"]},  # 5 Directors
]

# Flattened for quick membership checks
_SLOT_CODES = [c for r in MANAGEMENT_SLOTS for c in r["codes"]]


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
        "department": dept.department_name if dept else None,
        "department_code": acc.department_code,
        "department_acronym": dept.department_acronym if dept else None,
        "department_order": dept.display_order if dept else 999,
        "role_code": acc.role_code,
        "photo": acc.profile_photo_path,
        "bio": acc.biography or None,
        "join_date": acc.join_date.isoformat() if acc.join_date else None,
        "socials": {
            "linkedin": socials.get("linkedin") or meta.get("linkedin"),
            "twitter": socials.get("twitter") or meta.get("twitter"),
            "office_email": socials.get("office_email") or acc.email,
        },
        "show_on_board": bool(meta.get("show_on_board")),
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


async def get_leadership(db: AsyncSession) -> dict:
    people = [_person(a, p, d) for (a, p, d) in await _public_rows(db)]

    # ---------------- BOARD ----------------
    # Board = role R07, or explicitly flagged show_on_board.
    board = [p for p in people if p["role_code"] == BOARD_ROLE or p["show_on_board"]]
    board.sort(key=lambda x: (x["position_level"], x["position_order"], x["name"]))
    board_ids = {p["user_id"] for p in board}

    # ------------- MANAGEMENT --------------
    # Placement by POSITION slot. For each canonical seat we take the ONE
    # current holder whose position_code matches. Because _public_rows only
    # returns active+visible accounts, a seat can't show two people unless
    # two active accounts truly share a position_code (fix that in data).

    def _join_key(p):
        # people dicts carry join_date as ISO string or None
        return p.get("join_date") or ""

    holder_by_code = {}
    for p in sorted(people, key=_join_key, reverse=True):  # newest first
        code = p["position_code"]
        if code in _SLOT_CODES and p["user_id"] not in board_ids:
            holder_by_code.setdefault(code, p)  # first (newest) wins

    pos_rows = (
        (
            await db.execute(
                select(Position).where(Position.position_code.in_(_SLOT_CODES))
            )
        )
        .scalars()
        .all()
    )
    pos_by_code = {p.position_code: p for p in pos_rows}

    mgmt_rows, filled = [], 0
    for r in MANAGEMENT_SLOTS:
        slots = []
        for code in r["codes"]:
            pos = pos_by_code.get(code)
            holder = holder_by_code.get(code)
            if holder:
                filled += 1
            slots.append(
                {
                    "position_code": code,
                    "position_name": pos.position_name if pos else code,
                    "holder": holder,
                }
            )
        mgmt_rows.append({"row": r["row"], "slots": slots})

    # Management-role people whose position isn't a canonical slot →
    # shown under an "Senior Management" extra group (optional on the page).
    extra_mgmt = [
        p
        for p in people
        if p["role_code"] in MANAGEMENT_ROLES
        and p["position_code"] not in _SLOT_CODES
        and p["user_id"] not in board_ids
    ]
    extra_mgmt.sort(key=lambda x: (x["position_level"], x["position_order"], x["name"]))

    # ---------------- STAFF (grouped by department → subgroups) ----------------
    mgmt_ids = {h["user_id"] for h in holder_by_code.values()} | {
        p["user_id"] for p in extra_mgmt
    }
    staff = [
        p
        for p in people
        if p["user_id"] not in board_ids
        and p["user_id"] not in mgmt_ids
        and p["role_code"] not in MANAGEMENT_ROLES
        and p["role_code"] != BOARD_ROLE
    ]

    def subgroup_of(p):
        name = (p.get("position_name") or "").lower()
        if "head" in name and "cluster" in name:
            return ("head_of_clusters", "Head of Clusters", 1)
        if "regional" in name and "manager" in name:
            return ("regional_managers", "Regional Managers", 2)
        return ("team_members", "Team Members", 3)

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

    return {
        "board": board,
        "management": {"rows": mgmt_rows, "extra": extra_mgmt, "filled": filled},
        "staff": {"groups": staff_groups, "total": len(staff)},
        "counts": {
            "board": len(board),
            "management": filled + len(extra_mgmt),
            "staff": len(staff),
        },
    }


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
                    Account.is_public_visible == True,  # noqa: E712
                    Account.status == "active",
                )
            )
        )
    ).first()
    if not row:
        return None

    acc, pos, dept = row
    person = _person(acc, pos, dept)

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

    person["timeline"] = [
        {
            "position": (p.position_name if p else None),
            "department": (d.department_name if d else None),
            "started_at": t.started_at.isoformat() if t.started_at else None,
            "ended_at": t.ended_at.isoformat() if t.ended_at else None,
            "reason_label": reason_label(t.change_reason),
            "notes": t.notes,
            "is_current": t.ended_at is None,
        }
        for (t, p, d) in tl_rows
    ]

    return person
