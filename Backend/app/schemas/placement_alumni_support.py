from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field


class PlacementProjectItem(BaseModel):
    title: str = Field(..., min_length=2, max_length=150)
    description: str = Field(..., min_length=4, max_length=1500)
    tech_stack: str = Field(default="", max_length=250)
    link: Optional[str] = Field(default=None, max_length=300)


class PlacementCertificationItem(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    issuer: str = Field(..., min_length=2, max_length=150)
    issue_date: Optional[str] = Field(default=None, max_length=30)
    credential_url: Optional[str] = Field(default=None, max_length=300)


class PlacementProfileUpsertSchema(BaseModel):
    skills: List[str] = Field(default_factory=list)
    career_summary: Optional[str] = Field(default=None, max_length=1500)
    preferred_roles: List[str] = Field(default_factory=list)
    linkedin_url: Optional[str] = Field(default=None, max_length=300)
    github_url: Optional[str] = Field(default=None, max_length=300)
    portfolio_url: Optional[str] = Field(default=None, max_length=300)
    resume_doc_id: Optional[str] = Field(default=None, max_length=80)
    projects: List[PlacementProjectItem] = Field(default_factory=list)
    certifications: List[PlacementCertificationItem] = Field(default_factory=list)


class PlacementOpportunityCreateSchema(BaseModel):
    title: str = Field(..., min_length=3, max_length=180)
    company_name: str = Field(..., min_length=2, max_length=180)
    opportunity_type: Literal["Placement", "Internship", "Apprenticeship"] = "Placement"
    description: str = Field(..., min_length=5, max_length=3000)
    location: str = Field(default="On-Campus / Hybrid", max_length=150)
    stipend_or_ctc: str = Field(default="As per institutional drive", max_length=120)
    eligible_departments: List[str] = Field(default_factory=list)
    eligible_programmes: List[str] = Field(default_factory=list)
    eligible_semesters: List[int] = Field(default_factory=list)
    required_skills: List[str] = Field(default_factory=list)
    min_cgpa: float = Field(default=0.0, ge=0.0, le=10.0)
    deadline: str = Field(..., min_length=8, max_length=20)
    status: Literal["Open", "Closed", "Archived"] = "Open"


class PlacementOpportunityUpdateSchema(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=180)
    company_name: Optional[str] = Field(default=None, min_length=2, max_length=180)
    opportunity_type: Optional[Literal["Placement", "Internship", "Apprenticeship"]] = None
    description: Optional[str] = Field(default=None, min_length=5, max_length=3000)
    location: Optional[str] = Field(default=None, max_length=150)
    stipend_or_ctc: Optional[str] = Field(default=None, max_length=120)
    eligible_departments: Optional[List[str]] = None
    eligible_programmes: Optional[List[str]] = None
    eligible_semesters: Optional[List[int]] = None
    required_skills: Optional[List[str]] = None
    min_cgpa: Optional[float] = Field(default=None, ge=0.0, le=10.0)
    deadline: Optional[str] = Field(default=None, min_length=8, max_length=20)
    status: Optional[Literal["Open", "Closed", "Archived"]] = None


class PlacementApplySchema(BaseModel):
    cover_note: Optional[str] = Field(default=None, max_length=1500)
    resume_doc_id: Optional[str] = Field(default=None, max_length=80)


class PlacementApplicationStatusSchema(BaseModel):
    status: Literal["Applied", "Under Review", "Shortlisted", "Interview Scheduled", "Selected", "Rejected"]
    remarks: Optional[str] = Field(default=None, max_length=600)
    interview_date: Optional[str] = Field(default=None, max_length=40)


class AlumniConsentSchema(BaseModel):
    show_in_directory: bool = False
    share_email: bool = False
    share_phone: bool = False
    share_company_role: bool = True
    share_location: bool = False
    share_linkedin: bool = False


class AlumniRegisterSchema(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=150)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=30)
    enrollment_number: Optional[str] = Field(default=None, max_length=60)
    department_code: str = Field(..., min_length=2, max_length=30)
    programme_code: str = Field(default="", max_length=30)
    graduation_year: int = Field(..., ge=1960, le=2100)
    current_company: Optional[str] = Field(default=None, max_length=180)
    job_title: Optional[str] = Field(default=None, max_length=150)
    location: Optional[str] = Field(default=None, max_length=150)
    linkedin_url: Optional[str] = Field(default=None, max_length=300)
    achievements: Optional[str] = Field(default=None, max_length=1500)
    mentorship_available: bool = False
    public_consent: AlumniConsentSchema = Field(default_factory=AlumniConsentSchema)


class AlumniProfileUpdateSchema(BaseModel):
    phone: Optional[str] = Field(default=None, max_length=30)
    current_company: Optional[str] = Field(default=None, max_length=180)
    job_title: Optional[str] = Field(default=None, max_length=150)
    location: Optional[str] = Field(default=None, max_length=150)
    linkedin_url: Optional[str] = Field(default=None, max_length=300)
    achievements: Optional[str] = Field(default=None, max_length=1500)
    mentorship_available: Optional[bool] = None
    public_consent: Optional[AlumniConsentSchema] = None


class AlumniVerifySchema(BaseModel):
    decision: Literal["Approved", "Rejected"]
    remarks: Optional[str] = Field(default=None, max_length=500)


class AlumniEventCreateSchema(BaseModel):
    title: str = Field(..., min_length=3, max_length=180)
    event_type: Literal["Reunion", "Guest Lecture", "Mentorship Session", "Networking Meet", "Other"] = "Guest Lecture"
    event_date: str = Field(..., min_length=8, max_length=20)
    start_time: Optional[str] = Field(default=None, max_length=30)
    venue_or_link: str = Field(..., min_length=2, max_length=300)
    department_code: Optional[str] = Field(default=None, max_length=30)
    description: str = Field(..., min_length=5, max_length=2000)


class FeedbackCreateSchema(BaseModel):
    category: Literal[
        "Teaching",
        "Laboratory Facilities",
        "Library",
        "Infrastructure",
        "Academic Services",
        "General Suggestions",
    ]
    subject: str = Field(..., min_length=3, max_length=180)
    rating: int = Field(..., ge=1, le=5)
    comments: str = Field(..., min_length=5, max_length=2000)
    department_code: Optional[str] = Field(default=None, max_length=30)
    semester_number: Optional[int] = Field(default=None, ge=1, le=12)
    is_anonymous: bool = False


class GrievanceCreateSchema(BaseModel):
    category: Literal[
        "Academic Issues",
        "Document Issues",
        "Technical Issues",
        "Administrative Issues",
        "Other Institutional Issues",
    ]
    subject: str = Field(..., min_length=3, max_length=180)
    description: str = Field(..., min_length=8, max_length=3000)
    priority: Literal["Low", "Normal", "High", "Urgent"] = "Normal"
    assigned_department: Optional[str] = Field(default="Administration", max_length=80)
    attachment_doc_ids: List[str] = Field(default_factory=list)
    is_anonymous: bool = False


class GrievanceRespondSchema(BaseModel):
    status: Literal["Open", "In Review", "Action Taken", "Resolved", "Closed"]
    assigned_department: Optional[str] = Field(default=None, max_length=80)
    response_message: str = Field(..., min_length=2, max_length=2000)


class SavedReportFilterCreateSchema(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    report_scope: Literal["students", "attendance", "placements", "examinations", "grievances"] = "students"
    filters: Dict[str, Any] = Field(default_factory=dict)


class BackupRestoreSchema(BaseModel):
    confirm_restore: bool = False
    collections: Optional[List[str]] = None
