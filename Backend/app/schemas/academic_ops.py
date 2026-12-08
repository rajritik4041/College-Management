from typing import List, Literal, Optional

from pydantic import BaseModel, Field, model_validator


class CalendarEventCreateSchema(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(default="", max_length=1500)
    event_type: str = Field(
        ...,
        pattern=r"^(semester_start|semester_end|examination|practical_exam|holiday|college_event|assignment_deadline)$",
    )
    academic_session: str = Field(..., min_length=4, max_length=20)
    start_date: str = Field(..., min_length=8, max_length=25)
    end_date: Optional[str] = Field(default=None, max_length=25)
    department_code: Optional[str] = Field(default=None, max_length=20)
    programme_code: Optional[str] = Field(default=None, max_length=30)
    semester_number: Optional[int] = Field(default=None, ge=1, le=8)
    notify_users: bool = True


class CalendarEventUpdateSchema(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1500)
    event_type: Optional[str] = Field(
        default=None,
        pattern=r"^(semester_start|semester_end|examination|practical_exam|holiday|college_event|assignment_deadline)$",
    )
    academic_session: Optional[str] = Field(default=None, min_length=4, max_length=20)
    start_date: Optional[str] = Field(default=None, min_length=8, max_length=25)
    end_date: Optional[str] = Field(default=None, max_length=25)
    department_code: Optional[str] = Field(default=None, max_length=20)
    programme_code: Optional[str] = Field(default=None, max_length=30)
    semester_number: Optional[int] = Field(default=None, ge=1, le=8)


class TimetableSlotCreateSchema(BaseModel):
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: str = Field(..., min_length=2, max_length=30)
    semester_number: int = Field(..., ge=1, le=8)
    section_name: str = Field(..., min_length=1, max_length=10)
    academic_session: str = Field(..., min_length=4, max_length=20)
    subject_name: str = Field(..., min_length=2, max_length=150)
    subject_code: str = Field(..., min_length=2, max_length=30)
    faculty_id: str = Field(..., min_length=12, max_length=64)
    classroom: str = Field(..., min_length=1, max_length=60)
    day_of_week: Literal["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    start_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")
    end_time: str = Field(..., pattern=r"^\d{2}:\d{2}$")

    @model_validator(mode="after")
    def check_time_order(self) -> "TimetableSlotCreateSchema":
        sh, sm = map(int, self.start_time.split(":"))
        eh, em = map(int, self.end_time.split(":"))
        if not (0 <= sh <= 23 and 0 <= sm <= 59 and 0 <= eh <= 23 and 0 <= em <= 59):
            raise ValueError("Hours must be 00-23 and minutes 00-59")
        if (eh * 60 + em) <= (sh * 60 + sm):
            raise ValueError("End time must be after start time")
        return self


class TimetableSlotUpdateSchema(BaseModel):
    subject_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    subject_code: Optional[str] = Field(default=None, min_length=2, max_length=30)
    faculty_id: Optional[str] = Field(default=None, min_length=12, max_length=64)
    classroom: Optional[str] = Field(default=None, min_length=1, max_length=60)
    day_of_week: Optional[Literal["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]] = None
    start_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")
    end_time: Optional[str] = Field(default=None, pattern=r"^\d{2}:\d{2}$")


class AttendanceEntryInput(BaseModel):
    student_id: str = Field(..., min_length=12, max_length=64)
    status: Literal["present", "absent"]


class AttendanceMarkSchema(BaseModel):
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: str = Field(..., min_length=2, max_length=30)
    semester_number: int = Field(..., ge=1, le=8)
    section_name: str = Field(..., min_length=1, max_length=10)
    academic_session: str = Field(default="2026-27", min_length=4, max_length=20)
    subject_code: str = Field(..., min_length=2, max_length=30)
    subject_name: str = Field(..., min_length=2, max_length=150)
    attendance_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    session_label: str = Field(default="Regular", min_length=2, max_length=40)
    entries: List[AttendanceEntryInput] = Field(..., min_length=1, max_length=200)


class AttendanceUpdateSchema(BaseModel):
    status: Literal["present", "absent"]
    reason: str = Field(..., min_length=3, max_length=300)
