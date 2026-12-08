from typing import List, Optional

from pydantic import BaseModel, Field


class NoticeCreateSchema(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    content: str = Field(..., min_length=5, max_length=5000)
    category: str = Field(default="general", pattern=r"^(general|important|examination|academic)$")
    target_audience: str = Field(
        default="all_students",
        pattern=r"^(all_students|department|programme|semester|section|faculty)$",
    )
    target_departments: List[str] = Field(default_factory=list)
    target_programmes: List[str] = Field(default_factory=list)
    target_semesters: List[int] = Field(default_factory=list)
    target_sections: List[str] = Field(default_factory=list)
    is_pinned: bool = False
    is_published: bool = True
    publish_at: Optional[str] = Field(default=None, max_length=40)
    expires_at: Optional[str] = Field(default=None, max_length=40)
    attachment_doc_id: Optional[str] = Field(default=None, max_length=64)


class NoticeUpdateSchema(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    content: Optional[str] = Field(default=None, min_length=5, max_length=5000)
    category: Optional[str] = Field(default=None, pattern=r"^(general|important|examination|academic)$")
    target_audience: Optional[str] = Field(
        default=None,
        pattern=r"^(all_students|department|programme|semester|section|faculty)$",
    )
    target_departments: Optional[List[str]] = None
    target_programmes: Optional[List[str]] = None
    target_semesters: Optional[List[int]] = None
    target_sections: Optional[List[str]] = None
    is_pinned: Optional[bool] = None
    is_published: Optional[bool] = None
    publish_at: Optional[str] = Field(default=None, max_length=40)
    expires_at: Optional[str] = Field(default=None, max_length=40)
    attachment_doc_id: Optional[str] = Field(default=None, max_length=64)
