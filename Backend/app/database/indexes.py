import logging
from typing import Any

from pymongo import ASCENDING, DESCENDING

logger = logging.getLogger("mcaet.indexes")


async def ensure_indexes(db: Any) -> None:
    """Create all MongoDB indexes safely during startup."""
    await db["users"].create_index([("email", ASCENDING)], unique=True, name="uq_users_email")
    await db["users"].create_index([("role", ASCENDING), ("status", ASCENDING)], name="idx_users_role_status")

    await db["refresh_tokens"].create_index([("jti", ASCENDING)], unique=True, name="uq_refresh_jti")
    await db["refresh_tokens"].create_index([("user_id", ASCENDING), ("family_id", ASCENDING)], name="idx_refresh_user_fam")
    await db["refresh_tokens"].create_index([("expires_at", ASCENDING)], expireAfterSeconds=0, name="ttl_refresh_exp")

    await db["email_verification_tokens"].create_index([("user_id", ASCENDING)], name="idx_email_ver_user")
    await db["email_verification_tokens"].create_index([("expires_at", ASCENDING)], expireAfterSeconds=0, name="ttl_email_ver_exp")

    await db["password_reset_tokens"].create_index([("user_id", ASCENDING)], name="idx_pwd_reset_user")
    await db["password_reset_tokens"].create_index([("expires_at", ASCENDING)], expireAfterSeconds=0, name="ttl_pwd_reset_exp")

    await db["students"].create_index([("user_id", ASCENDING)], unique=True, name="uq_students_user")
    await db["students"].create_index([("enrollment_number", ASCENDING)], unique=True, name="uq_students_enrollment")
    await db["students"].create_index([("approval_status", ASCENDING), ("admission_year", ASCENDING)], name="idx_students_approval_year")
    await db["students"].create_index(
        [
            ("department_code", ASCENDING),
            ("programme_code", ASCENDING),
            ("current_academic_year", ASCENDING),
            ("section_name", ASCENDING),
            ("application_status", ASCENDING),
        ],
        name="idx_students_assignment_scope",
    )

    await db["professors"].create_index([("user_id", ASCENDING)], unique=True, name="uq_professors_user")
    await db["professors"].create_index([("employee_id", ASCENDING)], unique=True, name="uq_professors_emp_id")
    await db["professors"].create_index([("department_code", ASCENDING), ("approval_status", ASCENDING)], name="idx_professors_dept_status")

    await db["departments"].create_index([("code", ASCENDING)], unique=True, name="uq_departments_code")
    await db["programmes"].create_index([("code", ASCENDING)], unique=True, name="uq_programmes_code")
    await db["programmes"].create_index([("department_code", ASCENDING)], name="idx_programmes_dept")

    await db["academic_sessions"].create_index([("name", ASCENDING)], unique=True, name="uq_sessions_name")
    await db["sections"].create_index(
        [("name", ASCENDING), ("department_code", ASCENDING), ("programme_code", ASCENDING), ("academic_year", ASCENDING)],
        unique=True,
        name="uq_sections_scope",
    )

    await db["professor_assignments"].create_index(
        [
            ("professor_user_id", ASCENDING),
            ("department_code", ASCENDING),
            ("programme_code", ASCENDING),
            ("academic_year", ASCENDING),
            ("section_name", ASCENDING),
        ],
        unique=True,
        name="uq_prof_assignment_scope",
    )
    await db["professor_assignments"].create_index([("professor_id", ASCENDING), ("is_active", ASCENDING)], name="idx_prof_assignment_prof")

    await db["academic_qualifications"].create_index([("student_id", ASCENDING)], name="idx_qual_student")

    await db["semester_results"].create_index(
        [("student_id", ASCENDING), ("semester_number", ASCENDING), ("examination_type", ASCENDING), ("academic_session", ASCENDING)],
        unique=True,
        name="uq_semester_student_exam",
    )
    await db["semester_results"].create_index([("student_id", ASCENDING), ("verification_status", ASCENDING)], name="idx_semester_status")
    await db["semester_subjects"].create_index([("semester_result_id", ASCENDING)], name="idx_subjects_semester")
    await db["semester_history"].create_index([("student_id", ASCENDING), ("created_at", DESCENDING)], name="idx_sem_history_student")

    await db["documents"].create_index([("unique_file_id", ASCENDING)], unique=True, name="uq_documents_file_id")
    await db["documents"].create_index([("owner_user_id", ASCENDING), ("document_type", ASCENDING), ("is_active", ASCENDING)], name="idx_documents_owner_type")
    await db["documents"].create_index([("student_id", ASCENDING), ("is_active", ASCENDING)], name="idx_documents_student")
    await db["documents"].create_index([("document_type", ASCENDING), ("verification_status", ASCENDING)], name="idx_documents_type_status")

    await db["verification_records"].create_index([("student_id", ASCENDING), ("created_at", DESCENDING)], name="idx_verif_student_date")
    await db["approval_history"].create_index([("entity_id", ASCENDING), ("created_at", DESCENDING)], name="idx_history_entity_date")
    await db["correction_requests"].create_index([("student_id", ASCENDING), ("status", ASCENDING)], name="idx_correction_student_status")

    await db["notifications"].create_index([("user_id", ASCENDING), ("is_read", ASCENDING), ("created_at", DESCENDING)], name="idx_notif_user_read")
    await db["notifications"].create_index([("user_id", ASCENDING), ("event_key", ASCENDING)], name="idx_notif_user_event")
    await db["notification_preferences"].create_index([("user_id", ASCENDING)], unique=True, name="uq_notif_pref_user")

    await db["notices"].create_index([("is_published", ASCENDING), ("is_pinned", DESCENDING), ("created_at", DESCENDING)], name="idx_notices_pub_pin")
    await db["notices"].create_index([("category", ASCENDING), ("expires_at", ASCENDING)], name="idx_notices_cat_exp")

    await db["academic_calendar"].create_index([("academic_session", ASCENDING), ("start_date", ASCENDING)], name="idx_cal_session_start")
    await db["academic_calendar"].create_index([("event_type", ASCENDING), ("start_date", ASCENDING)], name="idx_cal_type_start")

    await db["timetables"].create_index([("department_code", ASCENDING), ("programme_code", ASCENDING), ("semester_number", ASCENDING), ("section_name", ASCENDING)], name="idx_tt_scope")
    await db["timetables"].create_index([("faculty_id", ASCENDING), ("day_of_week", ASCENDING)], name="idx_tt_faculty_day")
    await db["timetables"].create_index([("classroom", ASCENDING), ("day_of_week", ASCENDING)], name="idx_tt_room_day")

    await db["attendance"].create_index(
        [("student_id", ASCENDING), ("subject_code", ASCENDING), ("attendance_date", ASCENDING), ("session_label", ASCENDING)],
        unique=True,
        name="uq_attendance_student_subject_date_session",
    )
    await db["attendance"].create_index([("department_code", ASCENDING), ("semester_number", ASCENDING), ("attendance_date", DESCENDING)], name="idx_att_dept_sem_date")
    await db["attendance"].create_index([("faculty_id", ASCENDING), ("attendance_date", DESCENDING)], name="idx_att_faculty_date")

    await db["support_tickets"].create_index([("ticket_id", ASCENDING)], unique=True, name="uq_support_ticket_id")
    await db["support_tickets"].create_index([("student_id", ASCENDING), ("status", ASCENDING), ("created_at", DESCENDING)], name="idx_ticket_student_status")

    await db["id_cards"].create_index([("student_id", ASCENDING)], unique=True, name="uq_id_card_student")
    await db["id_cards"].create_index([("verification_token", ASCENDING)], unique=True, name="uq_id_card_token")

    await db["bulk_import_logs"].create_index([("created_at", DESCENDING)], name="idx_bulk_import_created")
    await db["bulk_import_logs"].create_index([("imported_by_user_id", ASCENDING)], name="idx_bulk_import_actor")

    await db["examinations"].create_index(
        [("academic_session", ASCENDING), ("exam_session_name", ASCENDING), ("programme_code", ASCENDING), ("department_code", ASCENDING), ("semester_number", ASCENDING)],
        name="idx_exams_scope",
    )
    await db["examination_applications"].create_index(
        [("examination_id", ASCENDING), ("student_id", ASCENDING)],
        unique=True,
        name="uq_exam_app_student",
    )
    await db["certificate_requests"].create_index([("application_number", ASCENDING)], unique=True, name="uq_cert_app_no")
    await db["certificate_requests"].create_index([("student_id", ASCENDING), ("status", ASCENDING)], name="idx_cert_student_status")
    await db["issued_certificates"].create_index([("certificate_request_id", ASCENDING)], unique=True, name="uq_issued_cert_req")

    await db["subjects"].create_index(
        [("subject_code", ASCENDING), ("academic_session", ASCENDING), ("programme_code", ASCENDING)],
        unique=True,
        name="uq_subject_session_prog",
    )
    await db["curriculum"].create_index(
        [("academic_session", ASCENDING), ("department_code", ASCENDING), ("programme_code", ASCENDING), ("semester_number", ASCENDING)],
        unique=True,
        name="uq_curriculum_snapshot",
    )
    await db["faculty_subject_allocations"].create_index(
        [("faculty_id", ASCENDING), ("subject_id", ASCENDING), ("section_name", ASCENDING), ("academic_session", ASCENDING)],
        unique=True,
        name="uq_faculty_subj_alloc",
    )

    await db["scholarships"].create_index([("status", ASCENDING), ("closing_date", ASCENDING)], name="idx_scholarships_status_close")
    await db["scholarship_applications"].create_index(
        [("scholarship_id", ASCENDING), ("student_id", ASCENDING)],
        unique=True,
        name="uq_scholarship_app_student",
    )

    await db["placement_profiles"].create_index([("student_id", ASCENDING)], unique=True, name="uq_placement_profile_student")
    await db["placement_opportunities"].create_index([("status", ASCENDING), ("deadline", ASCENDING)], name="idx_placement_opp_status")
    await db["placement_applications"].create_index(
        [("opportunity_id", ASCENDING), ("student_id", ASCENDING)],
        unique=True,
        name="uq_placement_app_student",
    )

    await db["alumni"].create_index([("email", ASCENDING)], unique=True, name="uq_alumni_email")
    await db["alumni"].create_index([("user_id", ASCENDING)], name="idx_alumni_user")
    await db["alumni"].create_index([("verification_status", ASCENDING), ("graduation_year", DESCENDING)], name="idx_alumni_status_yr")
    await db["alumni_events"].create_index([("event_date", ASCENDING)], name="idx_alumni_events_date")

    await db["feedback"].create_index([("category", ASCENDING), ("created_at", DESCENDING)], name="idx_feedback_cat_date")
    await db["grievance_tickets"].create_index([("ticket_id", ASCENDING)], unique=True, name="uq_grievance_ticket_id")
    await db["grievance_tickets"].create_index([("assigned_department", ASCENDING), ("status", ASCENDING)], name="idx_grievance_dept_status")

    await db["saved_report_filters"].create_index([("user_id", ASCENDING), ("created_at", DESCENDING)], name="idx_saved_filters_user")
    await db["backup_logs"].create_index([("created_at", DESCENDING)], name="idx_backup_logs_created")

    await db["audit_logs"].create_index([("created_at", DESCENDING)], name="idx_audit_created")
    await db["audit_logs"].create_index([("actor_user_id", ASCENDING), ("action", ASCENDING)], name="idx_audit_actor_action")
    await db["system_settings"].create_index([("key", ASCENDING)], unique=True, name="uq_system_settings_key")

    logger.info("All MongoDB indexes verified/created")
