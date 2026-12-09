from fastapi import APIRouter, Depends, Request, Query
from sqlalchemy.ext.asyncio import AsyncSession

from fastapi import UploadFile, File, HTTPException

from app.services.images import process_image, ImageException, ALLOWED_MIME


from app.db.apex_session import get_apex_db
from app.api.deps import get_current_user, require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    ArticleCategoryPublic,
    ArticleListItem,
    ArticleListResponse,
    ArticleDetail,
    ArticleCreate,
    ArticleUpdate,
    ArticleStatusUpdate,
)
from app.services.articles import (
    list_categories,
    list_articles,
    get_article,
    create_article,
    update_article,
    change_status,
    delete_article,
    set_cover_image,
)
from app.services.rbac import get_user_privileges
from app.db.session import get_db

router = APIRouter(prefix="/content", tags=["content"])


@router.get("/article-categories", response_model=list[ArticleCategoryPublic])
async def categories(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
):
    return [
        ArticleCategoryPublic.model_validate(c) for c in await list_categories(apex_db)
    ]


@router.get("/articles", response_model=ArticleListResponse)
async def list_view(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
    status: str | None = Query(None, alias="status"),
    category_id: int | None = None,
    q: str | None = None,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
):
    rows, total = await list_articles(
        apex_db,
        status_filter=status,
        category_id=category_id,
        q=q,
        page=page,
        size=size,
    )
    return ArticleListResponse(
        items=[ArticleListItem.model_validate(r) for r in rows],
        total=total,
        page=page,
        size=size,
        pages=(total + size - 1) // size if total else 0,
    )


@router.get("/articles/{article_id}", response_model=ArticleDetail)
async def detail(
    article_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
):
    art = await get_article(apex_db, article_id)
    return ArticleDetail.model_validate(art)


@router.post("/articles", response_model=ArticleDetail, status_code=201)
async def create(
    payload: ArticleCreate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_create")),
):
    art = await create_article(
        apex_db,
        payload=payload,
        author_user_id=actor.user_id,
        author_name_cached=actor.full_name,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return ArticleDetail.model_validate(art)


@router.patch("/articles/{article_id}", response_model=ArticleDetail)
async def update(
    article_id: int,
    payload: ArticleUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
    db: AsyncSession = Depends(get_db),
):
    # GUIDE-029: only the IT super admin changes the shown publisher or date (e.g. post as Head of Communications)
    sent = payload.model_fields_set
    if {"author_user_id", "author_name_cached", "published_at"} & sent:
        if actor.role_code != "R01":
            raise HTTPException(status_code=403, detail="Only the IT super admin can change the publisher or the date.")
        if "author_user_id" in sent and payload.author_user_id is not None:
            who = await db.get(Account, payload.author_user_id)
            if who is None:
                raise HTTPException(status_code=400, detail="Unknown publisher")
            payload.author_name_cached = f"{who.firstname} {who.lastname}"
    art = await update_article(
        apex_db,
        article_id=article_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return ArticleDetail.model_validate(art)


@router.post("/articles/{article_id}/status", response_model=ArticleDetail)
async def status_transition(
    article_id: int,
    payload: ArticleStatusUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    privs = await get_user_privileges(db, actor.user_id)
    art = await change_status(
        apex_db,
        article_id=article_id,
        target=payload.target_status,
        actor_id=actor.user_id,
        actor_has_publish="post_publish" in privs,
        actor_has_delete="post_delete" in privs,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return ArticleDetail.model_validate(art)


@router.post("/articles/{article_id}/cover-image", response_model=ArticleDetail)
async def upload_cover(
    article_id: int,
    request: Request,
    file: UploadFile = File(...),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_edit")),
):
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported MIME. Allowed: {', '.join(sorted(ALLOWED_MIME))}",
        )
    file_bytes = await file.read()
    try:
        public_path, w, h, size = process_image(
            file_bytes,
            kind=f"articles/{article_id}/cover",
            max_width=1920,
            max_height=1080,
        )
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))

    art = await set_cover_image(
        apex_db,
        article_id=article_id,
        cover_path=public_path,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return ArticleDetail.model_validate(art)


@router.post("/articles/body-image")
async def upload_body_image(
    file: UploadFile = File(...),
    actor: Account = Depends(require_privilege("post_create")),
):
    """
    Upload an inline image for an article body. Returns a public URL the
    frontend inserts into the markdown source as ![alt](URL).
    Not tied to a specific article — the path goes under /uploads/content/body/.
    """
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported MIME. Allowed: {', '.join(sorted(ALLOWED_MIME))}",
        )
    file_bytes = await file.read()
    try:
        public_path, w, h, size = process_image(
            file_bytes,
            kind="content/body",
            max_width=1280,
            max_height=900,
        )
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"url": public_path, "width": w, "height": h, "size_bytes": size}


@router.delete("/articles/{article_id}", status_code=204)
async def delete(
    article_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("post_delete")),
):
    await delete_article(
        apex_db,
        article_id=article_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None


@router.get("/authors")
async def content_authors(db: AsyncSession = Depends(get_db), actor: Account = Depends(require_privilege("post_edit"))):
    """GUIDE-029: people who can appear as publisher of an article: communications/content roles, the Head of
    Communications, and the person asking. Name and title only."""
    from sqlalchemy import or_, select
    from app.models import Position
    rows = (await db.execute(
        select(Account, Position).outerjoin(Position, Position.position_code == Account.position_code)
        .where(Account.status == "active",
               or_(Account.role_code.in_(("R03", "R04", "R30", "R31")), Account.position_code.in_(("PS22",)),
                   Account.user_id == actor.user_id))
        .order_by(Account.firstname)
    )).all()
    return [{"user_id": a.user_id, "name": f"{a.firstname} {a.lastname}", "title": p.position_name if p else None}
            for a, p in rows]
