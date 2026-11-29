from datetime import datetime, date
from pydantic import BaseModel, Field, EmailStr, field_validator, model_validator


VALID_STATUSES = {"active", "inactive", "archived"}
VALID_ASSOC_STATUSES = {"active", "suspended", "archived", "applicant"}


# ====================================================================
# PUBLIC schemas (used by /api/v1/public/clusters)
# ====================================================================


class PublicAssociation(BaseModel):
    """One association as shown on public site."""

    association_id: int
    association_name: str
    association_code: str | None
    description: str | None
    leader_name: str
    leader_position: str
    leader_photo_path: str | None
    company_name: str | None
    email: str | None
    telephone: str | None
    website_url: str | None
    is_featured: bool

    model_config = {"from_attributes": True}


class PublicClusterLeader(BaseModel):
    """One cluster leader (historical or current) for public display."""

    leader_id: int
    staff_name_cached: str
    organization: str | None = None
    staff_position_cached: str | None
    staff_photo_path: str | None
    title: str
    bio_en: str | None
    bio_rw: str | None
    bio_fr: str | None
    term_start: date
    term_end: date | None
    is_current: bool
    achievements_en: str | None

    model_config = {"from_attributes": True}


class PublicClusterDetail(BaseModel):
    cluster_id: int
    cluster_code: str
    slug: str
    name_en: str
    name_rw: str | None
    name_fr: str | None
    tagline_en: str | None
    description_en: str | None
    content_en: str | None
    cover_image_path: str | None
    icon_image_path: str | None
    accent_color: str | None  # extracted from metadata.color_accent

    current_leader: PublicClusterLeader | None
    leadership_history: list[PublicClusterLeader]
    associations_publicly_visible: bool
    associations: list[PublicAssociation]  # empty if not publicly visible

    model_config = {"from_attributes": True}


class PublicClusterListItem(BaseModel):
    cluster_id: int
    cluster_code: str
    slug: str
    name_en: str
    name_rw: str | None
    name_fr: str | None
    tagline_en: str | None
    icon_image_path: str | None
    cover_image_path: str | None
    accent_color: str | None
    current_leader_name: str | None
    association_count: int  # only counts publicly-visible if applicable

    model_config = {"from_attributes": True}


class PublicClustersResponse(BaseModel):
    items: list[PublicClusterListItem]
    total: int


# ====================================================================
# ADMIN read schemas
# ====================================================================


class AdminClusterListItem(BaseModel):
    cluster_id: int
    cluster_code: str
    slug: str
    name_en: str
    status: str
    associations_publicly_visible: bool
    current_leader_name: str | None
    leader_count: int
    association_count: int
    display_order: int

    model_config = {"from_attributes": True}


class AdminClusterListResponse(BaseModel):
    items: list[AdminClusterListItem]
    total: int


class AdminClusterLeader(BaseModel):
    leader_id: int
    cluster_id: int
    staff_user_id: int | None = None
    organization: str | None = None
    staff_name_cached: str
    staff_position_cached: str | None
    staff_email_cached: str | None
    staff_photo_path: str | None
    title: str
    bio_en: str | None
    bio_rw: str | None
    bio_fr: str | None
    term_start: date
    term_end: date | None
    is_current: bool
    achievements_en: str | None
    achievements_rw: str | None
    achievements_fr: str | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AdminAssociation(BaseModel):
    association_id: int
    cluster_id: int
    association_name: str
    association_code: str | None
    description: str | None
    leader_name: str
    leader_position: str
    leader_photo_path: str | None
    leader_bio: str | None
    company_name: str | None
    tin_number: str | None
    email: str | None
    telephone: str | None
    address: str | None
    website_url: str | None
    managed_by_user_id: int | None
    managed_by_name_cached: str | None
    managed_by_email_cached: str | None
    is_publicly_visible: bool
    is_featured: bool
    status: str
    display_order: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class AdminClusterDetail(BaseModel):
    cluster_id: int
    cluster_code: str
    slug: str
    name_en: str
    name_rw: str | None
    name_fr: str | None
    tagline_en: str | None
    tagline_rw: str | None
    tagline_fr: str | None
    description_en: str | None
    description_rw: str | None
    description_fr: str | None
    content_en: str | None
    content_rw: str | None
    content_fr: str | None
    cover_image_path: str | None
    icon_image_path: str | None
    status: str
    associations_publicly_visible: bool
    display_order: int
    leaders: list[AdminClusterLeader]
    associations: list[AdminAssociation]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ====================================================================
# ADMIN write schemas
# ====================================================================


class ClusterUpdate(BaseModel):
    name_en: str | None = Field(None, max_length=200)
    name_rw: str | None = Field(None, max_length=200)
    name_fr: str | None = Field(None, max_length=200)
    tagline_en: str | None = Field(None, max_length=300)
    tagline_rw: str | None = Field(None, max_length=300)
    tagline_fr: str | None = Field(None, max_length=300)
    description_en: str | None = None
    description_rw: str | None = None
    description_fr: str | None = None
    content_en: str | None = None
    content_rw: str | None = None
    content_fr: str | None = None
    status: str | None = None
    associations_publicly_visible: bool | None = None
    display_order: int | None = None

    @field_validator("status")
    @classmethod
    def vs(cls, v):
        if v is None:
            return v
        if v not in VALID_STATUSES:
            raise ValueError(f"status must be one of {sorted(VALID_STATUSES)}")
        return v


class ClusterLeaderCreate(BaseModel):
    """A current leader (no term_end) closes the previous term; a past leader (term_end set) is history only."""

    staff_user_id: int | None = Field(None, gt=0)
    leader_name: str | None = Field(None, min_length=2, max_length=300)
    organization: str | None = Field(None, max_length=200)
    photo_path: str | None = Field(None, max_length=500)
    title: str = Field(min_length=2, max_length=200)
    term_start: date
    term_end: date | None = None
    bio_en: str | None = None
    bio_rw: str | None = None
    bio_fr: str | None = None
    achievements_en: str | None = None
    achievements_rw: str | None = None
    achievements_fr: str | None = None


    @model_validator(mode="after")
    def _who(self):
        if not self.staff_user_id and not self.leader_name:
            raise ValueError("Give a staff member or the leader's name")
        if self.term_end and self.term_end < self.term_start:
            raise ValueError("term_end must be on or after term_start")
        return self


class ClusterLeaderUpdate(BaseModel):
    leader_name: str | None = Field(None, min_length=2, max_length=300)
    organization: str | None = Field(None, max_length=200)
    photo_path: str | None = Field(None, max_length=500)
    title: str | None = Field(None, max_length=200)
    bio_en: str | None = None
    bio_rw: str | None = None
    bio_fr: str | None = None
    achievements_en: str | None = None
    achievements_rw: str | None = None
    achievements_fr: str | None = None
    term_start: date | None = None
    term_end: date | None = None  # setting this closes the term


class AssociationCreate(BaseModel):
    association_name: str = Field(min_length=2, max_length=300)
    association_code: str | None = Field(None, max_length=30)
    description: str | None = None
    leader_name: str = Field(min_length=2, max_length=300)
    leader_position: str = Field(default="Chairperson", max_length=150)
    leader_bio: str | None = None
    company_name: str | None = Field(None, max_length=300)
    tin_number: str | None = Field(None, max_length=20)
    email: str | None = Field(None, max_length=300)
    telephone: str | None = Field(None, max_length=50)
    address: str | None = Field(None, max_length=500)
    website_url: str | None = Field(None, max_length=500)
    managed_by_user_id: int | None = Field(None, gt=0)
    is_publicly_visible: bool = False
    is_featured: bool = False
    display_order: int = 0


class AssociationUpdate(BaseModel):
    association_name: str | None = Field(None, max_length=300)
    association_code: str | None = Field(None, max_length=30)
    description: str | None = None
    leader_name: str | None = Field(None, max_length=300)
    leader_position: str | None = Field(None, max_length=150)
    leader_bio: str | None = None
    company_name: str | None = Field(None, max_length=300)
    tin_number: str | None = Field(None, max_length=20)
    email: str | None = Field(None, max_length=300)
    telephone: str | None = Field(None, max_length=50)
    address: str | None = Field(None, max_length=500)
    website_url: str | None = Field(None, max_length=500)
    managed_by_user_id: int | None = None
    is_publicly_visible: bool | None = None
    is_featured: bool | None = None
    status: str | None = None
    display_order: int | None = None

    @field_validator("status")
    @classmethod
    def vs(cls, v):
        if v is None:
            return v
        if v not in VALID_ASSOC_STATUSES:
            raise ValueError(f"status must be one of {sorted(VALID_ASSOC_STATUSES)}")
        return v


class RequestAssociationsRequest(BaseModel):
    requester_name: str = Field(min_length=2, max_length=200)
    requester_email: EmailStr
    organization: str | None = Field(None, max_length=200)
    purpose: str = Field(min_length=10, max_length=2000)
    phone: str | None = Field(None, max_length=50)


class RequestAssociationsResponse(BaseModel):
    ok: bool
    message: str
    request_id: int | None = None
