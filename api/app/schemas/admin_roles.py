from datetime import datetime
from pydantic import BaseModel, Field, field_validator


class PrivilegePublic(BaseModel):
    privilege_code: str
    name: str
    description: str | None
    category: str | None = "general"

    model_config = {"from_attributes": True}


class PrivilegeWithAssignment(PrivilegePublic):
    is_assigned: bool


class RoleListItem(BaseModel):
    role_code: str
    name: str
    description: str | None
    hierarchy_level: int = 5
    privilege_count: int
    staff_count: int
    is_protected: bool

    model_config = {"from_attributes": True}


class RoleListResponse(BaseModel):
    items: list[RoleListItem]
    total: int


class RoleDetail(BaseModel):
    role_code: str
    name: str
    description: str | None
    hierarchy_level: int = 5
    is_protected: bool
    staff_count: int
    privileges: list[PrivilegeWithAssignment]

    model_config = {"from_attributes": True}


class RoleCreate(BaseModel):
    role_code: str = Field(min_length=2, max_length=5)
    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(None, max_length=500)
    hierarchy_level: int = Field(default=5, ge=0, le=99)
    privilege_codes: list[str] = Field(default_factory=list)

    @field_validator("role_code")
    @classmethod
    def validate_code(cls, v):
        import re

        v = v.upper()
        if not re.match(r"^R[0-9]{1,4}$", v):
            raise ValueError("role_code must be R followed by 1-4 digits (e.g., R10)")
        return v


class RoleUpdate(BaseModel):
    name: str | None = Field(None, min_length=2, max_length=100)
    description: str | None = Field(None, max_length=500)
    hierarchy_level: int | None = Field(None, ge=0, le=99)


class RolePrivilegesReplace(BaseModel):
    privilege_codes: list[str]
