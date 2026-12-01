from datetime import datetime, timezone
from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import HTTPException
from app.models import SiteAnnouncement
from app.services.audit import write_audit
def _now() -> datetime:
 return datetime.now(timezone.utc)
# -------- Public: active announcement --------
async def fetch_active_announcement(db: AsyncSession) -> SiteAnnouncement | None:
 """Single highest-priority published announcement currently in its window."""
 now_ts = _now()
 stmt = (
  select(SiteAnnouncement)
  .where(
   SiteAnnouncement.status == "published",
   SiteAnnouncement.starts_at <= now_ts,
   SiteAnnouncement.ends_at >= now_ts,
  )
  .order_by(
   SiteAnnouncement.display_order.asc(), SiteAnnouncement.created_at.desc()
  )
  .limit(1)
 )
 return (await db.execute(stmt)).scalar_one_or_none()
MAX_BARS = 2


async def fetch_active_announcements(db: AsyncSession, limit: int = MAX_BARS) -> list[SiteAnnouncement]:
 """Up to two published announcements in their window, most important first (display order, then newest).
 Two bars at once are only possible when a super admin published the second one (see change_status)."""
 now_ts = _now()
 stmt = (
  select(SiteAnnouncement)
  .where(
   SiteAnnouncement.status == "published",
   SiteAnnouncement.starts_at <= now_ts,
   SiteAnnouncement.ends_at >= now_ts,
  )
  .order_by(SiteAnnouncement.display_order.asc(), SiteAnnouncement.created_at.desc())
  .limit(max(1, min(limit, MAX_BARS)))
 )
 return list((await db.execute(stmt)).scalars().all())


async def _overlapping_published(db: AsyncSession, a: SiteAnnouncement) -> int:
 stmt = select(SiteAnnouncement.announcement_id).where(
  SiteAnnouncement.status == "published",
  SiteAnnouncement.announcement_id != a.announcement_id,
  SiteAnnouncement.starts_at <= a.ends_at,
  SiteAnnouncement.ends_at >= a.starts_at,
 )
 return len((await db.execute(stmt)).all())
# -------- Admin: list grouped by status --------
async def list_grouped(db: AsyncSession) -> dict:
 rows = (
  (
   await db.execute(
    select(SiteAnnouncement).order_by(
     SiteAnnouncement.display_order.asc(),
     SiteAnnouncement.starts_at.desc(),
    )
   )
  )
  .scalars()
  .all()
 )
 now_ts = _now()
 active, scheduled, draft, hidden, archived = [], [], [], [], []
 for a in rows:
  if a.status == "draft":
   draft.append(a)
  elif a.status == "hidden":
   hidden.append(a)
  elif a.status == "archived":
   archived.append(a)
  elif a.status == "published":
   if a.starts_at <= now_ts <= a.ends_at:
    active.append(a)
   elif a.starts_at > now_ts:
    scheduled.append(a)
   else:
    # published but window ended → treat as archived in the UI
    archived.append(a)
 return {
  "items_active": active,
  "items_scheduled": scheduled,
  "items_draft": draft,
  "items_hidden": hidden,
  "items_archived": archived,
  "total": len(rows),
 }
# -------- Admin: detail / create / update / delete --------
async def get_announcement(db: AsyncSession, announcement_id: int) -> SiteAnnouncement:
 a = (
  await db.execute(
   select(SiteAnnouncement).where(
    SiteAnnouncement.announcement_id == announcement_id
   )
  )
 ).scalar_one_or_none()
 if a is None:
  raise HTTPException(status_code=404, detail="Announcement not found")
 return a
async def create_announcement(
 db: AsyncSession,
 *,
 payload,
 actor_id: int,
 actor_name: str | None,
 actor_is_super_admin: bool,
 ip: str | None,
 user_agent: str | None,
) -> SiteAnnouncement:
 # Only super_admin can create 'custom' type or requires_super_admin=True
 if (
  payload.announcement_type == "custom" or payload.requires_super_admin
 ) and not actor_is_super_admin:
  raise HTTPException(
   status_code=403,
   detail="Only super admins can create 'custom' announcements or super-admin-only entries.",
  )
 now_ts = _now()
 a = SiteAnnouncement(
  **payload.model_dump(),
  status="draft",
  created_by_user_id=actor_id,
  created_by_name_cached=actor_name,
  extra_metadata={},
  created_at=now_ts,
  updated_at=now_ts,
 )
 db.add(a)
 await db.commit()
 await db.refresh(a)
 await write_audit(
  user_id=actor_id,
  action_type="announcement_created",
  entity_type="announcement",
  entity_id=str(a.announcement_id),
  after_state={
   "type": a.announcement_type,
   "title_en": a.title_en,
   "starts_at": str(a.starts_at),
  },
  ip_address=ip,
  user_agent=user_agent,
 )
 return a
async def update_announcement(
 db: AsyncSession,
 *,
 announcement_id: int,
 payload,
 actor_id: int,
 actor_is_super_admin: bool,
 ip: str | None,
 user_agent: str | None,
) -> SiteAnnouncement:
 a = await get_announcement(db, announcement_id)
 if a.requires_super_admin and not actor_is_super_admin:
  raise HTTPException(
   status_code=403, detail="Only super admins can edit this announcement."
  )
 updates = payload.model_dump(exclude_unset=True)
 if not updates:
  return a
 # Window sanity if both being updated
 new_start = updates.get("starts_at", a.starts_at)
 new_end = updates.get("ends_at", a.ends_at)
 if new_end <= new_start:
  raise HTTPException(status_code=400, detail="ends_at must be after starts_at")
 if (
  "requires_super_admin" in updates
  and updates["requires_super_admin"]
  and not actor_is_super_admin
 ):
  raise HTTPException(
   status_code=403, detail="Only super admins can flag requires_super_admin."
  )
 before = {k: getattr(a, k) for k in updates.keys()}
 for k, v in updates.items():
  setattr(a, k, v)
 a.updated_at = _now()
 await db.commit()
 await db.refresh(a)
 await write_audit(
  user_id=actor_id,
  action_type="announcement_updated",
  entity_type="announcement",
  entity_id=str(a.announcement_id),
  before_state={k: str(v) if v is not None else None for k, v in before.items()},
  after_state={k: str(v) if v is not None else None for k, v in updates.items()},
  ip_address=ip,
  user_agent=user_agent,
 )
 return a
ALLOWED_STATUS_TRANSITIONS = {
 "draft": {"published", "archived"},
 "published": {"hidden", "archived"},
 "hidden": {"published", "archived"},
 "archived": set(),  # terminal
}
async def change_status(
 db: AsyncSession,
 *,
 announcement_id: int,
 target: str,
 actor_id: int,
 actor_is_super_admin: bool,
 ip: str | None,
 user_agent: str | None,
) -> SiteAnnouncement:
 a = await get_announcement(db, announcement_id)
 if a.requires_super_admin and not actor_is_super_admin:
  raise HTTPException(
   status_code=403,
   detail="Only super admins can change status of this announcement.",
  )
 if target == a.status:
  return a
 if target not in ALLOWED_STATUS_TRANSITIONS.get(a.status, set()):
  raise HTTPException(
   status_code=400, detail=f"Cannot transition from {a.status} to {target}"
  )
 if target == "published":
  others = await _overlapping_published(db, a)
  if others >= MAX_BARS:
   raise HTTPException(status_code=409, detail="Two announcements are already published for these dates. "
                       "Unpublish one first (the site shows at most two bars).")
  if others == 1 and not actor_is_super_admin:
   raise HTTPException(status_code=403, detail="Another announcement is already published for these dates. "
                       "Only a super admin can run two bars at the same time.")
 before_status = a.status
 a.status = target
 a.updated_at = _now()
 await db.commit()
 await db.refresh(a)
 await write_audit(
  user_id=actor_id,
  action_type=f"announcement_status_{target}",
  entity_type="announcement",
  entity_id=str(a.announcement_id),
  before_state={"status": before_status},
  after_state={"status": target},
  ip_address=ip,
  user_agent=user_agent,
 )
 return a
async def set_icon(
 db: AsyncSession,
 *,
 announcement_id: int,
 icon_path: str,
 actor_id: int,
 ip: str | None,
 user_agent: str | None,
) -> SiteAnnouncement:
 a = await get_announcement(db, announcement_id)
 before = a.icon_image_path
 a.icon_image_path = icon_path
 a.updated_at = _now()
 await db.commit()
 await db.refresh(a)
 await write_audit(
  user_id=actor_id,
  action_type="announcement_icon_updated",
  entity_type="announcement",
  entity_id=str(a.announcement_id),
  before_state={"icon_image_path": before},
  after_state={"icon_image_path": icon_path},
  ip_address=ip,
  user_agent=user_agent,
 )
 return a
async def delete_announcement(
 db: AsyncSession,
 *,
 announcement_id: int,
 actor_id: int,
 actor_is_super_admin: bool,
 ip: str | None,
 user_agent: str | None,
) -> None:
 a = await get_announcement(db, announcement_id)
 if a.status != "draft":
  raise HTTPException(
   status_code=400,
   detail=f"Cannot delete announcement in status '{a.status}'. Use Archive instead.",
  )
 if a.requires_super_admin and not actor_is_super_admin:
  raise HTTPException(
   status_code=403, detail="Only super admins can delete this announcement."
  )
 snapshot = {
  "announcement_id": a.announcement_id,
  "type": a.announcement_type,
  "title_en": a.title_en,
 }
 await db.delete(a)
 await db.commit()
 await write_audit(
  user_id=actor_id,
  action_type="announcement_deleted",
  entity_type="announcement",
  entity_id=str(announcement_id),
  before_state=snapshot,
  ip_address=ip,
  user_agent=user_agent,
 )
