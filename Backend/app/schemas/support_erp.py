from typing import Literal, Optional

from pydantic import BaseModel, Field

SUPPORT_CATEGORIES_PATTERN = (
    r"^(Name correction|Father's Name correction|Mother's Name correction|Enrollment correction|"
    r"Department correction|Programme correction|Date of Birth correction|Address correction|"
    r"Document replacement|Academic record correction|Technical support|Other)$"
)


class SupportTicketCreateSchema(BaseModel):
    category: str = Field(..., pattern=SUPPORT_CATEGORIES_PATTERN)
    subject: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5, max_length=2000)
    requested_value: Optional[str] = Field(default=None, max_length=400)
    supporting_doc_id: Optional[str] = Field(default=None, max_length=64)


class SupportTicketReviewSchema(BaseModel):
    status: Literal["Under Review", "Approved", "Rejected", "Resolved"]
    response_text: str = Field(..., min_length=2, max_length=1500)
    apply_requested_change: bool = False
    assigned_authority: Optional[Literal["faculty", "admin"]] = None


class BulkImportCommitSchema(BaseModel):
    csv_or_xlsx_filename: str = Field(default="import.csv", max_length=150)
    auto_approve: bool = False
    rows: list[dict] = Field(..., min_length=1, max_length=1000)
