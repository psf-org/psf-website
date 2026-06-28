from datetime import datetime
from pydantic import BaseModel, Field, EmailStr, field_validator, model_validator

VALID_CATEGORIES = {"contact", "suggestion", "complaint", "testimonial", "ai_query"}
VALID_SERVICE_CATEGORIES = {
    "exhibitions",
    "trade_mission",
    "advocacy",
    "trainings",
    "health_scheme",
    "networking",
    "membership",
    "other",
    "general",
}
VALID_STATUSES = {"new", "in_progress", "resolved", "spam"}


# ====================================================================
# PUBLIC submissions (no auth)
# ====================================================================


class PublicContactSubmission(BaseModel):
    """Contact form — basic 'get in touch' message."""

    name: str = Field(min_length=2, max_length=300)
    email: EmailStr | None = None
    phone: str | None = Field(None, max_length=50)
    organization: str | None = Field(None, max_length=300)
    subject: str | None = Field(None, max_length=300)
    body: str = Field(min_length=10, max_length=5000)
    service_category: str | None = None
    service_event_id: int | None = None
    source_url: str | None = Field(None, max_length=500)

    @model_validator(mode="after")
    def require_email_or_phone(self):
        if not self.email and not self.phone:
            raise ValueError("At least one of email or phone is required")
        return self

    @field_validator("service_category")
    @classmethod
    def validate_service_category(cls, v):
        if v is None:
            return v
        if v not in VALID_SERVICE_CATEGORIES:
            raise ValueError(
                f"service_category must be one of: {sorted(VALID_SERVICE_CATEGORIES)}"
            )
        return v


class PublicSuggestionSubmission(PublicContactSubmission):
    """Suggestion form — public can also flag this as complaint via `is_complaint`."""

    is_complaint: bool = False


class PublicTestimonialSubmission(PublicContactSubmission):
    """Testimonial form. Goes to inbox; admin reviews; if approved → public."""

    rating: int | None = Field(None, ge=1, le=5)


# ====================================================================
# PUBLIC output (testimonials page)
# ====================================================================


class PublicTestimonial(BaseModel):
    message_id: int
    display_text: str  # testimonial_display_text or body
    submitter_name: str
    submitter_organization: str | None
    service_category: str | None
    service_event_id: int | None
    submitted_at: datetime
    testimonial_approved_at: datetime | None

    model_config = {"from_attributes": True}


class PublicTestimonialsResponse(BaseModel):
    items: list[PublicTestimonial]
    total: int


# ====================================================================
# ADMIN read
# ====================================================================


class InboxListItem(BaseModel):
    message_id: int
    category: str
    subject: str | None
    body_preview: str  # First 200 chars
    submitter_name: str
    submitter_email: str | None
    submitter_phone: str | None
    submitter_organization: str | None
    service_category: str | None
    service_event_id: int | None
    status: str
    is_testimonial_approved: bool
    assigned_to_name_cached: str | None
    responded_at: datetime | None
    submitted_at: datetime

    model_config = {"from_attributes": True}


class InboxListResponse(BaseModel):
    items: list[InboxListItem]
    total: int
    unread_count: int  # status='new'
    page: int
    size: int
    pages: int


class InboxDetail(BaseModel):
    message_id: int
    category: str
    subject: str | None
    body: str
    submitter_name: str
    submitter_email: str | None
    submitter_phone: str | None
    submitter_organization: str | None
    service_category: str | None
    service_event_id: int | None
    status: str
    assigned_to_user_id: int | None
    assigned_to_name_cached: str | None
    response_text: str | None
    response_via: str | None
    responded_at: datetime | None
    responded_by_name_cached: str | None
    is_testimonial_approved: bool
    testimonial_display_text: str | None
    testimonial_approved_at: datetime | None
    source_url: str | None
    submitter_ip: str | None
    submitted_at: datetime
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ====================================================================
# ADMIN write
# ====================================================================


class InboxUpdate(BaseModel):
    status: str | None = None
    service_category: str | None = None
    service_event_id: int | None = None
    assigned_to_user_id: int | None = None

    @field_validator("status")
    @classmethod
    def validate_status(cls, v):
        if v is None:
            return v
        if v not in VALID_STATUSES:
            raise ValueError(f"status must be one of: {sorted(VALID_STATUSES)}")
        return v


class InboxResponseRequest(BaseModel):
    response_text: str = Field(min_length=2, max_length=5000)
    response_via: str = Field(default="email")
    mark_resolved: bool = True  # Set status to 'resolved' after responding


class TestimonialApprovalRequest(BaseModel):
    approved: bool
    display_text: str | None = Field(None, max_length=5000)  # Optional override
