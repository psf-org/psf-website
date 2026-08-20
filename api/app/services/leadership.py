from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Account, Position, Department, EmploymentTimeline

# --- Tier definition: role_code decides the tier -------------------
BOARD_ROLE = "R07"  # board_member
MANAGEMENT_ROLES = ("R06", "R08")  # executive_level, senior_manager

# --- Canonical management slots: always rendered, even when vacant --
# Row 1 = CEO, Row 2 = COO/CAO, Row 3 = Directors.
# If your DB uses different codes for these, change them HERE only.
"""MANAGEMENT_SLOTS = [
    {"row": 1, "codes": ["PS01"]},
    {"row": 2, "codes": ["PS03", "PS02"]},
    {"row": 3, "codes": ["DR01", "DR02", "DR03", "DR04", "DR05"]},
]"""

MANAGEMENT_SLOTS = [
    {"row": 1, "codes": ["PS01"]},  # CEO
    {"row": 2, "codes": ["PS03", "PS02"]},  # COO, CAO
    {"row": 3, "codes": ["PS09", "PS08", "PS11", "PS10", "PS15"]},  # Directors
]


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
        "is_acting": bool(override),
        "position_code": acc.position_code,
        "position_name": position_name,
        "position_level": pos.hierarchy_level if pos else 99,
        "position_order": pos.display_order if pos else 0,
        "department": dept.department_name if dept else None,
        "department_acronym": dept.department_acronym if dept else None,
        "department_order": dept.display_order if dept else 999,
        "role_code": acc.role_code,
        "photo": acc.profile_photo_path,
        "bio": acc.biography or None,
        "socials": {
            "linkedin": socials.get("linkedin") or meta.get("linkedin"),
            "twitter": socials.get("twitter") or meta.get("twitter"),
            "office_email": socials.get("office_email") or acc.email,
        },
        "show_on_board": bool(meta.get("show_on_board")),
    }


async def _public_rows(db: AsyncSession):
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
    board = [p for p in people if p["role_code"] == BOARD_ROLE or p["show_on_board"]]
    board.sort(key=lambda x: (x["position_level"], x["position_order"], x["name"]))

    # ------------- MANAGEMENT --------------
    mgmt_by_code = {
        p["position_code"]: p for p in people if p["role_code"] in MANAGEMENT_ROLES
    }
    slot_codes = [c for r in MANAGEMENT_SLOTS for c in r["codes"]]

    pos_rows = (
        (
            await db.execute(
                select(Position).where(Position.position_code.in_(slot_codes))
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
            holder = mgmt_by_code.get(code)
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

    # Management people whose position isn't one of the canonical slots
    extra_mgmt = [
        p
        for p in people
        if p["role_code"] in MANAGEMENT_ROLES and p["position_code"] not in slot_codes
    ]
    extra_mgmt.sort(key=lambda x: (x["position_level"], x["position_order"], x["name"]))

    # ---------------- STAFF ----------------
    board_ids = {p["user_id"] for p in board}
    staff = [
        p
        for p in people
        if p["role_code"] != BOARD_ROLE
        and p["role_code"] not in MANAGEMENT_ROLES
        and p["user_id"] not in board_ids
    ]

    groups: dict[str, dict] = {}
    for p in staff:
        key = p["department"] or "Other"
        g = groups.setdefault(
            key,
            {
                "department": key,
                "acronym": p["department_acronym"],
                "order": p["department_order"],
                "people": [],
            },
        )
        g["people"].append(p)

    for g in groups.values():
        # heads first (lower hierarchy_level), then display_order, then name
        g["people"].sort(
            key=lambda x: (x["position_level"], x["position_order"], x["name"])
        )

    staff_groups = sorted(groups.values(), key=lambda g: (g["order"], g["department"]))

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
            .limit(5)
        )
    ).all()

    person["timeline"] = [
        {
            "position": (p.position_name if p else None),
            "department": (d.department_name if d else None),
            "started_at": t.started_at.isoformat() if t.started_at else None,
            "ended_at": t.ended_at.isoformat() if t.ended_at else None,
            "notes": t.notes,
        }
        for (t, p, d) in tl_rows
    ]
    return person
