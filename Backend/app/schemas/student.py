from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator


class PersonalInfoSchema(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    father_name: str = Field(..., min_length=2, max_length=120)
    mother_name: str = Field(..., min_length=2, max_length=120)
    date_of_birth: str = Field(..., min_length=8, max_length=20, description="YYYY-MM-DD")
    gender: Optional[str] = Field(default=None, max_length=30)
    mobile_number: str = Field(..., min_length=10, max_length=15)
    alternate_mobile_number: Optional[str] = Field(default=None, max_length=15)
    email: EmailStr
    permanent_address: str = Field(..., min_length=5, max_length=350)
    current_address: str = Field(..., min_length=5, max_length=350)
    state: str = Field(..., min_length=2, max_length=80)
    district: str = Field(..., min_length=2, max_length=80)
    pin_code: str = Field(..., pattern=r"^\d{6}$")
    profile_photo_doc_id: Optional[str] = None

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()


class AdmissionInfoSchema(BaseModel):
    enrollment_number: str = Field(..., min_length=3, max_length=40)
    registration_number: Optional[str] = Field(default=None, max_length=40)
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: str = Field(..., min_length=2, max_length=30)
    admission_year: int = Field(..., ge=2000, le=2035)
    academic_session: str = Field(..., min_length=4, max_length=20)
    current_academic_year: int = Field(..., ge=1, le=5)
    current_semester: int = Field(..., ge=0, le=8)
    section_name: str = Field(default="A", min_length=1, max_length=10)
    admission_category: Optional[str] = Field(default=None, max_length=40)
    hostel_status: Optional[str] = Field(default=None, max_length=80)

    @field_validator("enrollment_number", "department_code", "programme_code", "section_name")
    @classmethod
    def normalize_upper(cls, v: str) -> str:
        return v.strip().upper()


class ClassTenthInfoSchema(BaseModel):
    board_name: str = Field(..., min_length=2, max_length=120)
    school_name: str = Field(..., min_length=2, max_length=150)
    passing_year: int = Field(..., ge=1990, le=2035)
    roll_number: str = Field(..., min_length=2, max_length=40)
    total_marks: float = Field(..., gt=0, le=2000)
    obtained_marks: float = Field(..., ge=0, le=2000)
    percentage: float = Field(..., ge=0, le=100)
    result_status: str = Field(..., min_length=2, max_length=30)
    marksheet_doc_id: Optional[str] = None

    @model_validator(mode="after")
    def check_marks(self) -> "ClassTenthInfoSchema":
        if self.obtained_marks > self.total_marks:
            raise ValueError("Obtained marks cannot exceed total marks")
        return self


class ClassTwelfthInfoSchema(BaseModel):
    board_name: str = Field(..., min_length=2, max_length=120)
    school_name: str = Field(..., min_length=2, max_length=150)
    stream: str = Field(..., min_length=2, max_length=80)
    passing_year: int = Field(..., ge=1990, le=2035)
    roll_number: str = Field(..., min_length=2, max_length=40)
    total_marks: float = Field(..., gt=0, le=2000)
    obtained_marks: float = Field(..., ge=0, le=2000)
    percentage: float = Field(..., ge=0, le=100)
    result_status: str = Field(..., min_length=2, max_length=30)
    marksheet_doc_id: Optional[str] = None

    @model_validator(mode="after")
    def check_marks(self) -> "ClassTwelfthInfoSchema":
        if self.obtained_marks > self.total_marks:
            raise ValueError("Obtained marks cannot exceed total marks")
        return self


class PreviousQualificationCreateSchema(BaseModel):
    qualification_type: str = Field(..., min_length=2, max_length=80)
    university_name: str = Field(..., min_length=2, max_length=150)
    college_name: str = Field(..., min_length=2, max_length=150)
    passing_year: int = Field(..., ge=1990, le=2035)
    total_marks: Optional[float] = Field(default=None, gt=0, le=10000)
    obtained_marks: Optional[float] = Field(default=None, ge=0, le=10000)
    cgpa: Optional[float] = Field(default=None, ge=0, le=10)
    percentage: Optional[float] = Field(default=None, ge=0, le=100)
    certificate_doc_id: Optional[str] = None

    @model_validator(mode="after")
    def check_marks(self) -> "PreviousQualificationCreateSchema":
        if self.total_marks is not None and self.obtained_marks is not None:
            if self.obtained_marks > self.total_marks:
                raise ValueError("Obtained marks cannot exceed total marks")
        return self


class PhdCourseworkItem(BaseModel):
    course_code: str = Field(..., min_length=2, max_length=30)
    course_title: str = Field(..., min_length=2, max_length=150)
    credits: float = Field(..., gt=0, le=20)
    grade: Optional[str] = Field(default=None, max_length=10)
    status: str = Field(default="In Progress", max_length=40)


class PhdProgressRecord(BaseModel):
    review_period: str = Field(..., min_length=2, max_length=60)
    summary: str = Field(..., min_length=5, max_length=500)
    supervisor_remark: Optional[str] = Field(default=None, max_length=300)
    certificate_doc_id: Optional[str] = None


class PhdProfileSchema(BaseModel):
    research_topic: Optional[str] = Field(default=None, max_length=300)
    research_registration_number: Optional[str] = Field(default=None, max_length=60)
    registration_date: Optional[str] = Field(default=None, max_length=30)
    supervisor_name: Optional[str] = Field(default=None, max_length=120)
    co_supervisor_name: Optional[str] = Field(default=None, max_length=120)
    coursework_records: List[PhdCourseworkItem] = Field(default_factory=list)
    progress_records: List[PhdProgressRecord] = Field(default_factory=list)
    comprehensive_exam_status: Optional[str] = Field(default="Pending", max_length=60)
    comprehensive_exam_date: Optional[str] = Field(default=None, max_length=30)
    thesis_submission_status: Optional[str] = Field(default="Not Submitted", max_length=60)
    thesis_submission_date: Optional[str] = Field(default=None, max_length=30)
    certificate_doc_ids: List[str] = Field(default_factory=list)


class StudentProfilePermittedUpdateSchema(BaseModel):
    mobile_number: Optional[str] = Field(default=None, min_length=10, max_length=15)
    alternate_mobile_number: Optional[str] = Field(default=None, max_length=15)
    current_address: Optional[str] = Field(default=None, min_length=5, max_length=350)
    hostel_status: Optional[str] = Field(default=None, max_length=80)
    profile_photo_doc_id: Optional[str] = None


class CorrectionResubmitSchema(BaseModel):
    correction_request_id: Optional[str] = None
    notes: str = Field(..., min_length=3, max_length=500)
