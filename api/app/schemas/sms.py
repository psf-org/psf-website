from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field, field_validator


class SmsCampaignListItem(BaseModel):
    campaign_id: int
    name: str
    message_body_preview: str  # First 100 chars
    segment_count: int
    sender_name_cached: str | None
    total_recipients: int
    total_sent: int
    total_delivered: int
    total_failed: int
    credits_used: int
    cost_estimate_rwf: Decimal
    status: str
    sent_at: datetime | None
    completed_at: datetime | None
    created_at: datetime


class SmsCampaignListResponse(BaseModel):
    items: list[SmsCampaignListItem]
    total: int


class SmsRecipientItem(BaseModel):
    recipient_id: int
    phone_number: str
    status: str
    error_message: str | None
    credits_used: int
    sent_at: datetime | None
    delivered_at: datetime | None

    model_config = {"from_attributes": True}


class SmsCampaignDetail(BaseModel):
    campaign_id: int
    name: str
    message_body: str
    segment_count: int
    sender_user_id: int
    sender_name_cached: str | None
    total_recipients: int
    total_sent: int
    total_delivered: int
    total_failed: int
    credits_used: int
    cost_estimate_rwf: Decimal
    status: str
    sent_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    recipients: list[SmsRecipientItem]


class SmsCampaignCreate(BaseModel):
    name: str = Field(min_length=2, max_length=300)
    message_body: str = Field(min_length=2, max_length=1600)  # 10 segments
    phone_numbers_raw: str = Field(min_length=9)  # paste blob

    @field_validator("message_body")
    @classmethod
    def normalize_body(cls, v):
        return v.strip()


class SmsCampaignPreview(BaseModel):
    """Returned from /preview endpoint — no DB write yet."""

    message_body: str
    segment_count: int
    is_unicode: bool  # True if message uses non-GSM chars (emoji/RW accents)
    chars_per_segment: int
    parsed_phones: list[str]
    invalid_phones: list[str]  # raw entries we couldn't normalize
    valid_count: int
    estimated_credits: int
    estimated_cost_rwf: Decimal


class SmsCampaignSendRequest(BaseModel):
    confirm: bool = True  # safety guard
