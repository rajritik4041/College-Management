from enum import Enum


class UserRole(str, Enum):
    STUDENT = "student"
    PROFESSOR = "professor"
    ADMIN = "admin"


class UserAccountStatus(str, Enum):
    EMAIL_VERIFICATION_PENDING = "email_verification_pending"
    PENDING_APPROVAL = "pending_approval"
    PENDING_ADMIN_APPROVAL = "PENDING_ADMIN_APPROVAL"
    ACTIVE = "active"
    APPROVED = "APPROVED"
    REJECTED = "rejected"
    SUSPENDED = "suspended"


class AccountApprovalStatus(str, Enum):
    EMAIL_VERIFICATION_PENDING = "EMAIL_VERIFICATION_PENDING"
    PENDING_ADMIN_APPROVAL = "PENDING_ADMIN_APPROVAL"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    SUSPENDED = "SUSPENDED"


class ApplicationStatus(str, Enum):
    EMAIL_VERIFICATION_PENDING = "email_verification_pending"
    PROFILE_INCOMPLETE = "profile_incomplete"
    SUBMITTED = "submitted"
    PROFESSOR_REVIEW_PENDING = "professor_review_pending"
    CORRECTION_REQUIRED = "correction_required"
    PROFESSOR_APPROVED = "professor_approved"
    ADMIN_REVIEW_PENDING = "admin_review_pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    SUSPENDED = "suspended"


class ProfessorApprovalStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    SUSPENDED = "suspended"


class VerificationStatus(str, Enum):
    PENDING = "pending"
    SUBMITTED = "submitted"
    APPROVED = "approved"
    REJECTED = "rejected"
    CORRECTION_REQUIRED = "correction_required"


class ProgrammeLevel(str, Enum):
    UG = "UG"
    PG = "PG"
    PHD = "PHD"


class DocumentType(str, Enum):
    PROFILE_PHOTO = "profile_photo"
    TENTH_MARKSHEET = "tenth_marksheet"
    TWELFTH_MARKSHEET = "twelfth_marksheet"
    PREVIOUS_QUALIFICATION_CERTIFICATE = "previous_qualification_certificate"
    SEMESTER_MARKSHEET = "semester_marksheet"
    ADMISSION_DOCUMENT = "admission_document"
    PHD_CERTIFICATE = "phd_certificate"
    PROFESSOR_PROFILE_PHOTO = "professor_profile_photo"
    NOTICE_ATTACHMENT = "notice_attachment"
    SUPPORT_ATTACHMENT = "support_attachment"
    EXAM_DOC = "exam_doc"
    ISSUED_CERTIFICATE = "issued_certificate"
    SCHOLARSHIP_DOC = "scholarship_doc"
    PLACEMENT_RESUME = "placement_resume"
    GRIEVANCE_DOC = "grievance_doc"
    COLLEGE_LOGO = "college_logo"
    OTHER = "other"


class NotificationCategory(str, Enum):
    REGISTRATION = "registration"
    VERIFICATION = "verification"
    APPROVAL = "approval"
    REJECTION = "rejection"
    CORRECTION = "correction"
    ASSIGNMENT = "assignment"
    SECURITY = "security"
    SYSTEM = "system"
    NOTICE = "notice"
    ACADEMIC_CALENDAR = "academic_calendar"
    ATTENDANCE = "attendance"
    HELPDESK = "helpdesk"
    ID_CARD = "id_card"
    EXAMINATION = "examination"
    CERTIFICATE = "certificate"
    SCHOLARSHIP = "scholarship"
    PLACEMENT = "placement"
    ALUMNI = "alumni"
    GRIEVANCE = "grievance"


class NoticeCategory(str, Enum):
    GENERAL = "general"
    IMPORTANT = "important"
    EXAMINATION = "examination"
    ACADEMIC = "academic"


class NoticeAudience(str, Enum):
    ALL_STUDENTS = "all_students"
    DEPARTMENT = "department"
    PROGRAMME = "programme"
    SEMESTER = "semester"
    SECTION = "section"
    FACULTY = "faculty"


class CalendarEventType(str, Enum):
    SEMESTER_START = "semester_start"
    SEMESTER_END = "semester_end"
    EXAMINATION = "examination"
    PRACTICAL_EXAM = "practical_exam"
    HOLIDAY = "holiday"
    COLLEGE_EVENT = "college_event"
    ASSIGNMENT_DEADLINE = "assignment_deadline"


class SupportTicketStatus(str, Enum):
    PENDING = "Pending"
    UNDER_REVIEW = "Under Review"
    APPROVED = "Approved"
    REJECTED = "Rejected"
    RESOLVED = "Resolved"
