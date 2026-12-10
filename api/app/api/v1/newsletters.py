from fastapi import (
 APIRouter,
 BackgroundTasks,
 Depends,
 Request,
 Query,
 UploadFile,
 File,
 Form,
 HTTPException,
)
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.apex_session import get_apex_db
from app.db.session import get_db
from app.api.deps import get_current_user, require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
 NewsletterListItem,
 NewsletterListResponse,
 NewsletterDetail,
 NewsletterCreate,
 NewsletterUpdate,
 NewsletterStatusUpdate,
)
from app.services.newsletters import (
 list_newsletters,
 get_newsletter,
 create_newsletter,
 update_newsletter,
 set_thumbnail,
 replace_pdf,
 change_status,
 delete_newsletter,
)
from app.services.images import process_image, ImageException, ALLOWED_MIME
from app.services.files import save_pdf, FileException
from app.services.rbac import get_user_privileges


def _month(value: str):
 """GUIDE-029: the month field sends YYYY-MM; YYYY-MM-DD still works (back issues with a day)."""
 import re
 from datetime import date as _date
 v = (value or "").strip()
 if re.fullmatch(r"\d{4}-\d{2}", v):
  v += "-01"
 try:
  return _date.fromisoformat(v)
 except ValueError:
  raise HTTPException(status_code=400, detail="Publication month must look like 2026-11")


async def _shrink_later(newsletter_id: int, public_path: str) -> None:
 """Lighter PDF after the upload has answered (Ghostscript; see common/media.shrink_pdf)."""
 import asyncio
 from sqlalchemy import update as _upd
 from app.common.media import shrink_pdf
 from app.db.engines import ApexSession
 from app.models import Newsletter
 new_size = await asyncio.to_thread(shrink_pdf, public_path)
 if new_size:
  async with ApexSession() as s:
   await s.execute(_upd(Newsletter).where(Newsletter.newsletter_id == newsletter_id,
                                          Newsletter.pdf_path == public_path).values(pdf_size_bytes=new_size))
   await s.commit()
router = APIRouter(prefix="/content", tags=["content"])
@router.get("/newsletters", response_model=NewsletterListResponse)
async def list_view(
 apex_db: AsyncSession = Depends(get_apex_db),
 actor: Account = Depends(get_current_user),
 status: str | None = Query(None, alias="status"),
 q: str | None = None,
 page: int = Query(1, ge=1),
 size: int = Query(20, ge=1, le=100),
):
 rows, total = await list_newsletters(
  apex_db, status_filter=status, q=q, page=page, size=size
 )
 return NewsletterListResponse(
  items=[NewsletterListItem.model_validate(r) for r in rows],
  total=total,
  page=page,
  size=size,
  pages=(total + size - 1) // size if total else 0,
 )
@router.get("/newsletters/{newsletter_id}", response_model=NewsletterDetail)
async def detail(
 newsletter_id: int,
 apex_db: AsyncSession = Depends(get_apex_db),
 actor: Account = Depends(get_current_user),
):
 n = await get_newsletter(apex_db, newsletter_id)
 return NewsletterDetail.model_validate(n)
@router.post("/newsletters", response_model=NewsletterDetail, status_code=201)
async def create(
 request: Request,
 pdf: UploadFile = File(...),
 slug: str = Form(...),
 title_en: str = Form(...),
 title_rw: str = Form(""),
 title_fr: str = Form(""),
 description_en: str = Form(""),
 description_rw: str = Form(""),
 description_fr: str = Form(""),
 publication_month: str = Form(...),
 is_featured: bool = Form(False),
 ai_indexable: bool = Form(True),
 is_public_visible: bool = Form(True),
 background: BackgroundTasks = None,
 apex_db: AsyncSession = Depends(get_apex_db),
 actor: Account = Depends(require_privilege("post_create")),
):
 if pdf.content_type not in ("application/pdf", "application/x-pdf", "application/octet-stream"):
  raise HTTPException(status_code=400, detail="PDF file required")
 pm = _month(publication_month)            # checked before the file is stored
 pdf_bytes = await pdf.read()
 try:
  pdf_public, size_bytes = save_pdf(pdf_bytes, kind="newsletters/pending")
 except FileException as e:
  raise HTTPException(status_code=400, detail=str(e))
 payload_data = NewsletterCreate(
  slug=slug,
  title_en=title_en,
  title_rw=title_rw or None,
  title_fr=title_fr or None,
  description_en=description_en or None,
  description_rw=description_rw or None,
  description_fr=description_fr or None,
  publication_month=pm,
  is_featured=is_featured,
  ai_indexable=ai_indexable,
  is_public_visible=is_public_visible,
 )
 n = await create_newsletter(
  apex_db,
  payload=payload_data,
  pdf_path=pdf_public,
  pdf_size_bytes=size_bytes,
  author_user_id=actor.user_id,
  author_name_cached=actor.full_name,
  ip=get_client_ip(request),
  user_agent=request.headers.get("user-agent"),
 )
 out = NewsletterDetail.model_validate(n)
 if background is not None:
  background.add_task(_shrink_later, n.newsletter_id, n.pdf_path)
 return out
@router.patch("/newsletters/{newsletter_id}", response_model=NewsletterDetail)
async def update(
 newsletter_id: int,
 payload: NewsletterUpdate,
 request: Request,
 apex_db: AsyncSession = Depends(get_apex_db),
 actor: Account = Depends(require_privilege("post_edit")),
):
 if "published_at" in payload.model_fields_set and actor.role_code != "R01":   # GUIDE-029
  raise HTTPException(status_code=403, detail="Only the IT super admin can change the publication date.")
 n = await update_newsletter(
  apex_db,
  newsletter_id=newsletter_id,
  payload=payload,
  actor_id=actor.user_id,
  ip=get_client_ip(request),
  user_agent=request.headers.get("user-agent"),
 )
 return NewsletterDetail.model_validate(n)
@router.post("/newsletters/{newsletter_id}/thumbnail", response_model=NewsletterDetail)
async def upload_thumbnail(
 newsletter_id: int,
 request: Request,
 file: UploadFile = File(...),
 apex_db: AsyncSession = Depends(get_apex_db),
 actor: Account = Depends(require_privilege("post_edit")),
):
 if file.content_type not in ALLOWED_MIME:
  raise HTTPException(status_code=400, detail="Image file required")
 file_bytes = await file.read()
 try:
  public_path, _, _, _ = process_image(
   file_bytes,
   kind=f"newsletters/{newsletter_id}/thumb",
   max_width=600,
   max_height=600,
  )
 except ImageException as e:
  raise HTTPException(status_code=400, detail=str(e))
 n = await set_thumbnail(
  apex_db,
  newsletter_id=newsletter_id,
  thumbnail_path=public_path,
  actor_id=actor.user_id,
  ip=get_client_ip(request),
  user_agent=request.headers.get("user-agent"),
 )
 return NewsletterDetail.model_validate(n)
@router.post("/newsletters/{newsletter_id}/pdf", response_model=NewsletterDetail)
async def replace_newsletter_pdf(
 newsletter_id: int,
 request: Request,
 file: UploadFile = File(...),
 background: BackgroundTasks = None,
 apex_db: AsyncSession = Depends(get_apex_db),
 actor: Account = Depends(require_privilege("post_edit")),
):
 if file.content_type not in ("application/pdf", "application/x-pdf", "application/octet-stream"):
  raise HTTPException(status_code=400, detail="PDF file required")
 pdf_bytes = await file.read()
 try:
  public_path, size_bytes = save_pdf(
   pdf_bytes, kind=f"newsletters/{newsletter_id}/pdf"
  )
 except FileException as e:
  raise HTTPException(status_code=400, detail=str(e))
 n = await replace_pdf(
  apex_db,
  newsletter_id=newsletter_id,
  pdf_path=public_path,
  pdf_size_bytes=size_bytes,
  actor_id=actor.user_id,
  ip=get_client_ip(request),
  user_agent=request.headers.get("user-agent"),
 )
 out = NewsletterDetail.model_validate(n)
 if background is not None:
  background.add_task(_shrink_later, n.newsletter_id, n.pdf_path)
 return out
@router.post("/newsletters/{newsletter_id}/status", response_model=NewsletterDetail)
async def status_transition(
 newsletter_id: int,
 payload: NewsletterStatusUpdate,
 request: Request,
 apex_db: AsyncSession = Depends(get_apex_db),
 actor: Account = Depends(get_current_user),
 db: AsyncSession = Depends(get_db),
):
 privs = await get_user_privileges(db, actor.user_id)
 n = await change_status(
  apex_db,
  newsletter_id=newsletter_id,
  target=payload.target_status,
  actor_id=actor.user_id,
  actor_has_publish="post_publish" in privs,
  actor_has_delete="post_delete" in privs,
  ip=get_client_ip(request),
  user_agent=request.headers.get("user-agent"),
 )
 return NewsletterDetail.model_validate(n)
@router.delete("/newsletters/{newsletter_id}", status_code=204)
async def delete(
 newsletter_id: int,
 request: Request,
 apex_db: AsyncSession = Depends(get_apex_db),
 actor: Account = Depends(require_privilege("post_delete")),
):
 await delete_newsletter(
  apex_db,
  newsletter_id=newsletter_id,
  actor_id=actor.user_id,
  ip=get_client_ip(request),
  user_agent=request.headers.get("user-agent"),
 )
 return None
