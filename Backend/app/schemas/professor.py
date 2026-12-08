from typing import Optional

from pydantic import BaseModel, Field


class VerificationDecisionSchema(BaseModel):
    decision: str = Field(..., pattern=r"^(approved|rejected|correction_required)$")
    remarks: str = Field(default="", max_length=600)
    target_type: str = Field(
        default="application",
        pattern=r"^(application|personal|admission|tenth|twelfth|qualification|semester|phd_profile|document)$",
    )
    target_id: Optional[str] = None


class ProfessorProfileUpdateSchema(BaseModel):
    mobile_number: Optional[str] = Field(default=None, min_length=10, max_length=15)
    designation: Optional[str] = Field(default=None, min_length=2, max_length=100)
    profile_photo_doc_id: Optional[str] = None
