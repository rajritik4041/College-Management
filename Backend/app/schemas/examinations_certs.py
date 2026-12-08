from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, Field


class ExamScheduleSlotSchema(BaseModel):
    subject_code: str = Field(..., min_length=2, max_length=30)
    subject_name: str = Field(..., min_length=2, max_length=150)
    exam_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    exam_centre: str = Field(..., min_length=2, max_length=150)


class ExamEligibilityRulesSchema(BaseModel):
    min_attendance_pct: float = Field(default=0.0, ge=0.0, le=100.0)
    require_profile_approved: bool = False
    require_minimum_marked_classes: int = Field(default=0, ge=0, le=500)
    max_allowed_backlogs: int = Field(default=20, ge=0, le=50)


class ExaminationCreateSchema(BaseModel):
    academic_session: str = Field(..., min_length=4, max_length=20)
    exam_session_name: str = Field(..., min_length=3, max_length=120)
    programme_code: str = Field(..., min_length=2, max_length=30)
    department_code: str = Field(..., min_length=2, max_length=20)
    semester_number: int = Field(..., ge=1, le=8)
    exam_type: Literal["Regular", "Back", "Special", "Improvement"] = "Regular"
    exam_centre: str = Field(..., min_length=2, max_length=150)
    application_deadline: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    form_published: bool = False
    admit_cards_published: bool = False
    results_published: bool = False
    eligibility_rules: ExamEligibilityRulesSchema = Field(default_factory=ExamEligibilityRulesSchema)
    schedules: List[ExamScheduleSlotSchema] = Field(default_factory=list)


class ExaminationUpdateSchema(BaseModel):
    exam_session_name: Optional[str] = Field(default=None, min_length=3, max_length=120)
    exam_centre: Optional[str] = Field(default=None, min_length=2, max_length=150)
    application_deadline: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    form_published: Optional[bool] = None
    admit_cards_published: Optional[bool] = None
    results_published: Optional[bool] = None
    eligibility_rules: Optional[ExamEligibilityRulesSchema] = None
    schedules: Optional[List[ExamScheduleSlotSchema]] = None


class ExamFormSubmitSchema(BaseModel):
    subjects_applied: List[str] = Field(..., min_length=1, max_length=20)
    supporting_doc_ids: List[str] = Field(default_factory=list)
    remarks: str = Field(default="", max_length=500)


class ExamApplicationVerifySchema(BaseModel):
    decision: Literal["Under Verification", "Approved", "Rejected"]
    roll_number: Optional[str] = Field(default=None, max_length=40)
    remarks: str = Field(default="", max_length=500)


class ExamResultsPublishSchema(BaseModel):
    results: List[Dict[str, Any]] = Field(..., min_length=1, max_length=500)


class CertificateRequestCreateSchema(BaseModel):
    certificate_type: Literal[
        "Bonafide Certificate",
        "Character Certificate",
        "Migration Certificate",
        "Transfer Certificate",
        "Study Certificate",
        "Academic Transcript",
        "Other Institutional Certificate",
    ]
    purpose: str = Field(..., min_length=4, max_length=400)
    supporting_doc_ids: List[str] = Field(default_factory=list)
    additional_description: str = Field(default="", max_length=1000)


class CertificateReviewSchema(BaseModel):
    decision: Literal["Under Review", "Approved", "Issued", "Rejected"]
    remarks: str = Field(default="", max_length=500)
    official_ref_no: Optional[str] = Field(default=None, max_length=60)
    issued_certificate_doc_id: Optional[str] = Field(default=None, max_length=64)
