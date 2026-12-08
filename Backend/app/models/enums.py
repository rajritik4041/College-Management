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
