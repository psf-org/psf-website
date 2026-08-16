from pydantic import BaseModel, EmailStr, Field


class StatsOverview(BaseModel):
    member_count: int  # placeholder until members.psf.org.rw is wired
    member_count_is_static: bool  # tells UI to skip animation
    cluster_count: int  # real DB count
    association_count: int  # real DB count
    years_active: int  # static


class PublicTestimonial(BaseModel):
    testimonial_id: int
    submitter_name: str
    submitter_organization: str | None
    body: str  # display_text override OR original body
    submitted_at: str


class PublicTestimonialsResponse(BaseModel):
    items: list[PublicTestimonial]
    total: int


class NewsletterSubscribeRequest(BaseModel):
    email: EmailStr
    full_name: str | None = Field(None, max_length=300)
    language: str = Field(default="en", pattern="^(en|rw|fr)$")
    categories: list[str] = Field(default_factory=lambda: ["general"])
    source_url: str | None = Field(None, max_length=500)


class NewsletterSubscribeResponse(BaseModel):
    ok: bool
    message: str
    subscriber_id: int | None = None
