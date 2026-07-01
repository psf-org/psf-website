from fastapi import APIRouter, Depends, Request, UploadFile, File, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.apex_session import get_apex_db
from app.api.deps import require_privilege, get_client_ip
from app.models import Account
from app.schemas import (
    PublicClusterListItem,
    PublicClustersResponse,
    PublicClusterDetail,
    PublicAssociation,
    PublicClusterLeader,
    AdminClusterListItem,
    AdminClusterListResponse,
    AdminClusterDetail,
    AdminClusterLeader,
    AdminAssociation,
    ClusterUpdate,
    ClusterLeaderCreate,
    ClusterLeaderUpdate,
    AssociationCreate,
    AssociationUpdate,
    RequestAssociationsRequest,
    RequestAssociationsResponse,
)

from app.services.clusters import (
    list_clusters_admin,
    get_cluster,
    get_cluster_full,
    update_cluster,
    set_cluster_cover,
    list_leaders,
    add_leader,
    update_leader,
    delete_leader,
    list_associations,
    get_association,
    create_association,
    update_association,
    delete_association,
    fetch_public_clusters,
    fetch_public_cluster_detail,
    request_associations_list,
)
from app.services.images import process_image, ImageException, ALLOWED_MIME
from app.services.rbac import get_user_privileges


# ============================================================
# PUBLIC router — no auth
# ============================================================
public_router = APIRouter(prefix="/public/clusters", tags=["public-clusters"])


@public_router.get("", response_model=PublicClustersResponse)
async def list_public(apex_db: AsyncSession = Depends(get_apex_db)):
    items = await fetch_public_clusters(apex_db)
    return PublicClustersResponse(
        items=[PublicClusterListItem.model_validate(it) for it in items],
        total=len(items),
    )


@public_router.get("/{slug}", response_model=PublicClusterDetail)
async def detail_public(slug: str, apex_db: AsyncSession = Depends(get_apex_db)):
    data = await fetch_public_cluster_detail(apex_db, slug)
    return PublicClusterDetail(
        cluster_id=data["cluster_id"],
        cluster_code=data["cluster_code"],
        slug=data["slug"],
        name_en=data["name_en"],
        name_rw=data["name_rw"],
        name_fr=data["name_fr"],
        tagline_en=data["tagline_en"],
        description_en=data["description_en"],
        content_en=data["content_en"],
        cover_image_path=data["cover_image_path"],
        icon_image_path=data["icon_image_path"],
        accent_color=data["accent_color"],
        current_leader=(
            PublicClusterLeader.model_validate(data["current_leader"])
            if data["current_leader"]
            else None
        ),
        leadership_history=[
            PublicClusterLeader.model_validate(l) for l in data["leadership_history"]
        ],
        associations_publicly_visible=data["associations_publicly_visible"],
        associations=[
            PublicAssociation.model_validate(a) for a in data["associations"]
        ],
    )


# ============================================================
# ADMIN router — requires cluster_manage
# ============================================================
admin_router = APIRouter(prefix="/content/clusters", tags=["admin-clusters"])


@admin_router.get("", response_model=AdminClusterListResponse)
async def list_admin(
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    items = await list_clusters_admin(apex_db)
    return AdminClusterListResponse(
        items=[AdminClusterListItem.model_validate(it) for it in items],
        total=len(items),
    )


@admin_router.get("/{cluster_id}", response_model=AdminClusterDetail)
async def detail_admin(
    cluster_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    data = await get_cluster_full(apex_db, cluster_id)
    data["leaders"] = [AdminClusterLeader.model_validate(l) for l in data["leaders"]]
    data["associations"] = [
        AdminAssociation.model_validate(a) for a in data["associations"]
    ]
    return AdminClusterDetail.model_validate(data)


@admin_router.patch("/{cluster_id}", response_model=AdminClusterDetail)
async def update_cluster_endpoint(
    cluster_id: int,
    payload: ClusterUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    await update_cluster(
        apex_db,
        cluster_id=cluster_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    data = await get_cluster_full(apex_db, cluster_id)
    data["leaders"] = [AdminClusterLeader.model_validate(l) for l in data["leaders"]]
    data["associations"] = [
        AdminAssociation.model_validate(a) for a in data["associations"]
    ]
    return AdminClusterDetail.model_validate(data)


@admin_router.post("/{cluster_id}/cover", response_model=AdminClusterDetail)
async def upload_cluster_cover(
    cluster_id: int,
    request: Request,
    file: UploadFile = File(...),
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    if file.content_type not in ALLOWED_MIME:
        raise HTTPException(status_code=400, detail="Unsupported image MIME")
    file_bytes = await file.read()
    try:
        public_path, _, _, _ = process_image(
            file_bytes,
            kind=f"clusters/{cluster_id}",
            max_width=1920,
            max_height=720,
        )
    except ImageException as e:
        raise HTTPException(status_code=400, detail=str(e))

    await set_cluster_cover(
        apex_db,
        cluster_id=cluster_id,
        cover_path=public_path,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    data = await get_cluster_full(apex_db, cluster_id)
    data["leaders"] = [AdminClusterLeader.model_validate(l) for l in data["leaders"]]
    data["associations"] = [
        AdminAssociation.model_validate(a) for a in data["associations"]
    ]
    return AdminClusterDetail.model_validate(data)


# ============================================================
# Cluster Leaders subroutes
# ============================================================


@admin_router.get("/{cluster_id}/leaders", response_model=list[AdminClusterLeader])
async def leaders_list(
    cluster_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    rows = await list_leaders(apex_db, cluster_id)
    return [AdminClusterLeader.model_validate(l) for l in rows]


@admin_router.post(
    "/{cluster_id}/leaders", response_model=AdminClusterLeader, status_code=201
)
async def leaders_add(
    cluster_id: int,
    payload: ClusterLeaderCreate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    leader = await add_leader(
        apex_db,
        cluster_id=cluster_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return AdminClusterLeader.model_validate(leader)


@admin_router.patch(
    "/{cluster_id}/leaders/{leader_id}", response_model=AdminClusterLeader
)
async def leaders_update(
    cluster_id: int,
    leader_id: int,
    payload: ClusterLeaderUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    leader = await update_leader(
        apex_db,
        leader_id=leader_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    if leader.cluster_id != cluster_id:
        raise HTTPException(
            status_code=404, detail="Leader does not belong to this cluster"
        )
    return AdminClusterLeader.model_validate(leader)


@admin_router.delete("/{cluster_id}/leaders/{leader_id}", status_code=204)
async def leaders_delete(
    cluster_id: int,
    leader_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    await delete_leader(
        apex_db,
        leader_id=leader_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None


# ============================================================
# Associations subroutes
# ============================================================


@admin_router.get("/{cluster_id}/associations", response_model=list[AdminAssociation])
async def associations_list(
    cluster_id: int,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    rows = await list_associations(apex_db, cluster_id)
    return [AdminAssociation.model_validate(a) for a in rows]


@admin_router.post(
    "/{cluster_id}/associations", response_model=AdminAssociation, status_code=201
)
async def associations_create(
    cluster_id: int,
    payload: AssociationCreate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    a = await create_association(
        apex_db,
        cluster_id=cluster_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return AdminAssociation.model_validate(a)


@admin_router.patch(
    "/{cluster_id}/associations/{association_id}", response_model=AdminAssociation
)
async def associations_update(
    cluster_id: int,
    association_id: int,
    payload: AssociationUpdate,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    a = await update_association(
        apex_db,
        association_id=association_id,
        payload=payload,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    if a.cluster_id != cluster_id:
        raise HTTPException(
            status_code=404, detail="Association does not belong to this cluster"
        )
    return AdminAssociation.model_validate(a)


@admin_router.delete("/{cluster_id}/associations/{association_id}", status_code=204)
async def associations_delete(
    cluster_id: int,
    association_id: int,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
    actor: Account = Depends(require_privilege("cluster_manage")),
):
    await delete_association(
        apex_db,
        association_id=association_id,
        actor_id=actor.user_id,
        ip=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return None


@public_router.post(
    "/{slug}/request-associations", response_model=RequestAssociationsResponse
)
async def request_associations_endpoint(
    slug: str,
    payload: RequestAssociationsRequest,
    request: Request,
    apex_db: AsyncSession = Depends(get_apex_db),
):
    result = await request_associations_list(
        apex_db,
        slug=slug,
        payload=payload,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
    )
    return RequestAssociationsResponse(**result)
