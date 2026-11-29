from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

def live(alias: str) -> str:
    a = f"{alias}." if alias else ""
    return f"{a}revoked_at IS NULL AND {a}starts_at <= now() AND ({a}expires_at IS NULL OR {a}expires_at > now())"


_SOURCES = text(f"""
SELECT p.privilege_name, 'role' AS source, a.role_code AS via, NULL::timestamptz AS expires_at
  FROM accounts a JOIN role_privileges rp ON rp.role_code = a.role_code JOIN privileges p USING (privilege_id)
 WHERE a.user_id = :uid
UNION ALL
SELECT p.privilege_name, 'temporary_role', g.role_code, g.expires_at
  FROM user_role_grants g JOIN role_privileges rp ON rp.role_code = g.role_code JOIN privileges p USING (privilege_id)
 WHERE g.user_id = :uid AND {live('g')}
UNION ALL
SELECT p.privilege_name, 'grant:' || u.effect, u.scope, u.expires_at
  FROM user_privileges u JOIN privileges p USING (privilege_id)
 WHERE u.user_id = :uid AND {live('u')}
""")


async def privilege_sources(db: AsyncSession, user_id: int) -> list[dict]:
    rows = (await db.execute(_SOURCES, {"uid": user_id})).mappings().all()
    return [dict(r) for r in rows]


def resolve(sources: list[dict]) -> tuple[set[str], set[str]]:
    """Returns (all effective privileges, privileges that come from outside the primary role)."""
    granted, extra, denied = set(), set(), set()
    for s in sources:
        if s["source"] == "grant:revoke":
            denied.add(s["privilege_name"])
            continue
        granted.add(s["privilege_name"])
        if s["source"] != "role":
            extra.add(s["privilege_name"])
    return granted - denied, extra - denied


async def get_user_privileges(db: AsyncSession, user_id: int) -> set[str]:
    return resolve(await privilege_sources(db, user_id))[0]


async def active_roles(db: AsyncSession, user_id: int) -> list[str]:
    q = text(f"SELECT role_code FROM user_role_grants WHERE user_id = :uid AND {live('')} ORDER BY role_code")
    return list((await db.execute(q, {"uid": user_id})).scalars().all())
