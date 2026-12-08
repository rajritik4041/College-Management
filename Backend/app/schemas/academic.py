from typing import List, Optional

from pydantic import BaseModel, Field, model_validator


class SemesterSubjectInput(BaseModel):
    subject_name: str = Field(..., min_length=2, max_length=150)
    subject_code: str = Field(..., min_length=2, max_length=30)
    credits: float = Field(..., gt=0, le=20)
    max_marks: float = Field(..., gt=0, le=500)
    obtained_marks: float = Field(..., ge=0, le=500)
    grade: str = Field(..., min_length=1, max_length=10)

    @model_validator(mode="after")
    def validate_marks(self) -> "SemesterSubjectInput":
        if self.obtained_marks > self.max_marks:
            raise ValueError(f"Obtained marks exceed max marks for subject {self.subject_code}")
        return self


class SemesterResultCreateSchema(BaseModel):
    semester_number: int = Field(..., ge=1, le=8)
    academic_session: str = Field(..., min_length=4, max_length=20)
    examination_type: str = Field(default="Regular", pattern=r"^(Regular|Backlog|Special|Improvement)$")
    result_declaration_date: str = Field(..., min_length=8, max_length=25)
    sgpa: float = Field(..., ge=0, le=10)
    cgpa: float = Field(..., ge=0, le=10)
    result_status: str = Field(..., pattern=r"^(Pass|Fail|Back|Incomplete|Promoted|Result Awaited)$")
    marksheet_doc_id: str = Field(..., min_length=12, max_length=64)
    subjects: List[SemesterSubjectInput] = Field(..., min_length=1, max_length=20)


class SemesterAdvanceSchema(BaseModel):
    remarks: str = Field(default="", max_length=300)


class SemesterUpdateSchema(BaseModel):
    new_semester: int = Field(..., ge=1, le=8)
    academic_session: Optional[str] = Field(default=None, min_length=4, max_length=20)
    reason: str = Field(default="", max_length=300)


class SemesterCorrectionRequestCreate(BaseModel):
    target_type: str = Field(..., pattern=r"^(semester|personal|admission|tenth|twelfth|qualification|phd_profile|document)$")
    target_id: Optional[str] = None
    reason: str = Field(..., min_length=5, max_length=500)
    requested_changes: str = Field(..., min_length=5, max_length=1000)
    supporting_doc_id: Optional[str] = None
