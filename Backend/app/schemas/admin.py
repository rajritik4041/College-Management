from typing import Any, Dict, List, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class ProfessorApprovalDecisionSchema(BaseModel):
    decision: str = Field(..., pattern=r"^(approved|rejected|suspended)$")
    remarks: str = Field(default="", max_length=500)


class ProfessorAssignmentCreateSchema(BaseModel):
    professor_id: str = Field(..., min_length=12, max_length=64)
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: Optional[str] = Field(default=None, max_length=30)
    academic_year: Optional[int] = Field(default=None, ge=1, le=5)
    section_name: Optional[str] = Field(default=None, max_length=10)
    designation: Optional[str] = Field(default=None, max_length=100)
    responsibilities: Optional[str] = Field(default=None, max_length=400)

    @field_validator("department_code", "programme_code", "section_name")
    @classmethod
    def normalize_upper(cls, v: Optional[str]) -> Optional[str]:
        return v.strip().upper() if v else v


class CreateAdminSchema(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def norm_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()


class DocumentVerifyDecisionSchema(BaseModel):
    decision: str = Field(..., pattern=r"^(approved|rejected|correction_required)$")
    remarks: str = Field(default="", max_length=500)


class StudentExportRequestSchema(BaseModel):
    department_code: Optional[str] = None
    programme_code: Optional[str] = None
    admission_year: Optional[int] = None
    current_semester: Optional[int] = None
    section_name: Optional[str] = None
    academic_session: Optional[str] = None
    student_status: Optional[str] = None
    result_status: Optional[str] = None
    study_year: Optional[int] = Field(default=None, ge=1, le=6)
    manual_year_override: bool = False
    fields: List[str] = Field(
        default_factory=lambda: [
            "enrollment_number",
            "full_name",
            "department",
            "programme",
            "current_semester",
            "section",
        ]
    )
    format: str = Field(default="preview", pattern=r"^(preview|json|csv|xlsx|pdf)$")
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=50, ge=1, le=500)


class DepartmentUpsertSchema(BaseModel):
    code: str = Field(..., min_length=2, max_length=20)
    name: str = Field(..., min_length=3, max_length=150)
    short_description: str = Field(..., min_length=5, max_length=500)
    established_year: Optional[str] = Field(default=None, max_length=20)
    is_active: bool = True

    @field_validator("code")
    @classmethod
    def upper_code(cls, v: str) -> str:
        return v.strip().upper()


class ProgrammeUpsertSchema(BaseModel):
    code: str = Field(..., min_length=2, max_length=30)
    name: str = Field(..., min_length=3, max_length=150)
    degree_type: str = Field(..., pattern=r"^(B\.Tech|M\.Tech|Ph\.D\.)$")
    level: str = Field(..., pattern=r"^(UG|PG|PHD)$")
    department_code: str = Field(..., min_length=2, max_length=20)
    total_semesters: int = Field(..., ge=0, le=10)
    duration_years: int = Field(..., ge=1, le=6)
    is_active: bool = True

    @field_validator("code", "department_code")
    @classmethod
    def upper_codes(cls, v: str) -> str:
        return v.strip().upper()


class AcademicSessionUpsertSchema(BaseModel):
    name: str = Field(..., min_length=4, max_length=20)
    start_year: int = Field(..., ge=2000, le=2040)
    end_year: int = Field(..., ge=2001, le=2041)
    is_current: bool = False
    is_active: bool = True


class SectionUpsertSchema(BaseModel):
    name: str = Field(..., min_length=1, max_length=10)
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: str = Field(..., min_length=2, max_length=30)
    academic_year: int = Field(..., ge=1, le=5)
    is_active: bool = True

    @field_validator("name", "department_code", "programme_code")
    @classmethod
    def upper_vals(cls, v: str) -> str:
        return v.strip().upper()


class AdminStudentDecisionSchema(BaseModel):
    decision: str = Field(..., pattern=r"^(approved|rejected|correction_required|suspended)$")
    remarks: str = Field(default="", max_length=600)


class AccountStatusUpdateSchema(BaseModel):
    status: str = Field(..., pattern=r"^(active|suspended)$")
    reason: str = Field(default="", max_length=400)


class SystemSettingUpdateSchema(BaseModel):
    value: Any
    meta: Optional[Dict[str, Any]] = None
