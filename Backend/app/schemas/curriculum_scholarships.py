from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class SubjectCreateSchema(BaseModel):
    subject_code: str = Field(..., min_length=2, max_length=30)
    subject_name: str = Field(..., min_length=2, max_length=150)
    academic_session: str = Field(..., min_length=4, max_length=20)
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: str = Field(..., min_length=2, max_length=30)
    semester_number: int = Field(..., ge=1, le=8)
    credits: float = Field(..., gt=0, le=20)
    subject_type: Literal["Theory", "Practical", "Theory+Practical"] = "Theory"
    syllabus: str = Field(default="", max_length=3000)
    is_elective: bool = False
    prerequisite_codes: List[str] = Field(default_factory=list)


class CurriculumUpsertSchema(BaseModel):
    academic_session: str = Field(..., min_length=4, max_length=20)
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: str = Field(..., min_length=2, max_length=30)
    semester_number: int = Field(..., ge=1, le=8)
    subject_codes: List[str] = Field(..., min_length=1, max_length=30)
    notes: str = Field(default="", max_length=500)


class FacultyAllocationCreateSchema(BaseModel):
    faculty_id: str = Field(..., min_length=12, max_length=64)
    subject_id: str = Field(..., min_length=12, max_length=64)
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: str = Field(..., min_length=2, max_length=30)
    semester_number: int = Field(..., ge=1, le=8)
    section_name: str = Field(..., min_length=1, max_length=10)
    academic_session: str = Field(..., min_length=4, max_length=20)
    weekly_hours: float = Field(default=4.0, gt=0, le=40)


class ScholarshipCreateSchema(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    provider: str = Field(default="Government / Institutional", max_length=150)
    description: str = Field(..., min_length=5, max_length=3000)
    eligibility_criteria: str = Field(..., min_length=5, max_length=1500)
    required_documents: List[str] = Field(default_factory=list)
    opening_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    closing_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    min_cgpa: float = Field(default=0.0, ge=0.0, le=10.0)
    status: Literal["Draft", "Published", "Closed"] = "Draft"


class ScholarshipUpdateSchema(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    description: Optional[str] = Field(default=None, min_length=5, max_length=3000)
    eligibility_criteria: Optional[str] = Field(default=None, min_length=5, max_length=1500)
    required_documents: Optional[List[str]] = None
    opening_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    closing_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    min_cgpa: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    status: Optional[Literal["Draft", "Published", "Closed"]] = None


class ScholarshipApplySchema(BaseModel):
    supporting_doc_ids: List[str] = Field(..., min_length=1, max_length=15)
    statement: str = Field(default="", max_length=1000)
    declared_family_income: Optional[float] = Field(default=None, ge=0)


class ScholarshipAppReviewSchema(BaseModel):
    decision: Literal["Under Verification", "Approved", "Rejected"]
    remarks: str = Field(default="", max_length=500)
