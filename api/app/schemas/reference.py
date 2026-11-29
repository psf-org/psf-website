from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

LeadershipTier = Literal["ceo", "deputy", "executive", "director", "senior"]


class DepartmentPublic(BaseModel):
    department_code: str
    department_name: str
    department_acronym: str
    is_active: bool
    display_order: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class DepartmentCreate(BaseModel):
    department_code: str = Field(min_length=2, max_length=5)
    department_name: str = Field(min_length=2, max_length=200)
    department_acronym: str = Field(min_length=1, max_length=10)
    display_order: int = Field(default=0, ge=0)

    @field_validator("department_code")
    @classmethod
    def validate_code(cls, v):
        import re
        if not re.match(r"^DP\d{2}$", v):
            raise ValueError("Department code must be DP followed by 2 digits, e.g. DP01")
        return v.upper()


class DepartmentUpdate(BaseModel):
    department_name: str | None = Field(None, min_length=2, max_length=200)
    department_acronym: str | None = Field(None, min_length=1, max_length=10)
    display_order: int | None = Field(None, ge=0)


class PositionPublic(BaseModel):
    position_code: str
    position_name: str
    position_acronym: str
    position_status: str
    hierarchy_level: int
    display_order: int
    leadership_tier: LeadershipTier | None = None
    leadership_order: int = 0
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PositionCreate(BaseModel):
    position_code: str = Field(min_length=3, max_length=6)
    position_name: str = Field(min_length=2, max_length=200)
    position_acronym: str = Field(default="", max_length=10)
    hierarchy_level: int = Field(default=5, ge=1, le=10)
    display_order: int = Field(default=0, ge=0)

    @field_validator("position_code")
    @classmethod
    def validate_code(cls, v):
        import re
        if not re.match(r"^PS\d{2,4}$", v):
            raise ValueError("Position code must be PS followed by 2-4 digits, e.g. PS17, PS101")
        return v.upper()


class PositionUpdate(BaseModel):
    position_name: str | None = Field(None, min_length=2, max_length=200)
    position_acronym: str | None = Field(None, max_length=10)
    hierarchy_level: int | None = Field(None, ge=1, le=10)
    display_order: int | None = Field(None, ge=0)
    # "none" removes the position from the leadership pages
    leadership_tier: LeadershipTier | Literal["none"] | None = None
    leadership_order: int | None = Field(None, ge=0, le=99)
