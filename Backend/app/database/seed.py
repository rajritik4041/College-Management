import logging
from typing import Any

from app.core.config import get_settings
from app.core.institution_data import (
    INSTITUTION_INFO,
    PUBLIC_ADMINISTRATION_REFERENCE,
    PUBLIC_FACULTY_DIRECTORY_REFERENCE,
    SEED_ACADEMIC_SESSIONS,
    SEED_DEPARTMENTS,
    SEED_PROGRAMMES,
)
from app.core.security import hash_password, utc_now
from app.models.enums import UserAccountStatus, UserRole

logger = logging.getLogger("mcaet.seed")


async def seed_institutional_config(db: Any) -> None:
    """Seed configurable academic departments, programmes, sessions, sections, and institution metadata."""
    now = utc_now()

    for dept in SEED_DEPARTMENTS:
        await db["departments"].update_one(
            {"code": dept["code"]},
            {
                "$setOnInsert": {**dept, "created_at": now, "updated_at": now},
            },
            upsert=True,
        )

    for prog in SEED_PROGRAMMES:
        await db["programmes"].update_one(
            {"code": prog["code"]},
            {
                "$setOnInsert": {**prog, "created_at": now, "updated_at": now},
            },
            upsert=True,
        )

        # Create default sections A and B for UG/PG years
        if prog["level"] in ("UG", "PG"):
            for yr in range(1, prog["duration_years"] + 1):
                for sec in ("A", "B"):
                    await db["sections"].update_one(
                        {
                            "name": sec,
                            "department_code": prog["department_code"],
                            "programme_code": prog["code"],
                            "academic_year": yr,
                        },
                        {
                            "$setOnInsert": {
                                "name": sec,
                                "department_code": prog["department_code"],
                                "programme_code": prog["code"],
                                "academic_year": yr,
                                "is_active": True,
                                "created_at": now,
                                "updated_at": now,
                            }
                        },
                        upsert=True,
                    )

    for sess in SEED_ACADEMIC_SESSIONS:
        await db["academic_sessions"].update_one(
            {"name": sess["name"]},
            {"$setOnInsert": {**sess, "created_at": now, "updated_at": now}},
            upsert=True,
        )

    default_settings = {
        "institution_info": INSTITUTION_INFO,
        "public_administration_reference": PUBLIC_ADMINISTRATION_REFERENCE,
        "public_faculty_directory_reference": PUBLIC_FACULTY_DIRECTORY_REFERENCE,
        "allow_student_registration": True,
        "allow_professor_registration": True,
        "require_admin_approval_for_student": True,
        "require_admin_approval_for_faculty": True,
        "max_document_size_mb": 5,
        "college_logo_doc_id": None,
        "notification_defaults": {"in_app_enabled": True, "email_enabled": True},
        "data_retention_days": {"audit_logs": 1095, "backups": 365},
        "enabled_modules": {
            "examinations": True,
            "certificates": True,
            "curriculum": True,
            "scholarships": True,
            "placements": True,
            "alumni": True,
            "feedback_grievance": True,
            "multilingual": True,
        },
    }
    for key, value in default_settings.items():
        await db["system_settings"].update_one(
            {"key": key},
            {"$setOnInsert": {"key": key, "value": value, "updated_by": "system_seed", "updated_at": now}},
            upsert=True,
        )

    await provision_initial_admin(db)
    await migrate_existing_records(db)


async def migrate_existing_records(db: Any) -> None:
    """Non-destructive migration ensuring pre-existing students/professors have approval_status."""
    now = utc_now()
    students = await db["students"].find({"approval_status": {"$in": [None, ""]}}).to_list(length=5000)
    for st in students:
        user = await db["users"].find_one({"_id": st["user_id"]})
        if not user:
            continue
        if not user.get("email_verified"):
            app_stat = "EMAIL_VERIFICATION_PENDING"
        elif user.get("status") == "suspended" or st.get("application_status") == "suspended":
            app_stat = "SUSPENDED"
        elif user.get("status") == "rejected" or st.get("application_status") == "rejected":
            app_stat = "REJECTED"
        elif user.get("status") in ("active", "APPROVED"):
            # Preserve access for pre-upgrade verified/active students
            app_stat = "APPROVED"
        else:
            app_stat = "PENDING_ADMIN_APPROVAL"
        await db["students"].update_one(
            {"_id": st["_id"]},
            {"$set": {"approval_status": app_stat, "updated_at": now}},
        )


async def provision_initial_admin(db: Any) -> None:
    """Securely provision initial administrator ONLY from environment variables if no admin exists."""
    settings = get_settings()
    if not settings.ADMIN_INITIAL_EMAIL or not settings.ADMIN_INITIAL_PASSWORD:
        return
    if settings.ADMIN_INITIAL_PASSWORD.startswith("ReplaceWith"):
        return

    existing_admin = await db["users"].find_one({"role": UserRole.ADMIN.value})
    if existing_admin:
        return

    email = settings.ADMIN_INITIAL_EMAIL.strip().lower()
    existing_user = await db["users"].find_one({"email": email})
    if existing_user:
        return

    now = utc_now()
    await db["users"].insert_one(
        {
            "email": email,
            "full_name": "MCAET System Administrator",
            "password_hash": hash_password(settings.ADMIN_INITIAL_PASSWORD),
            "role": UserRole.ADMIN.value,
            "status": UserAccountStatus.ACTIVE.value,
            "email_verified": True,
            "token_version": 0,
            "last_login_at": None,
            "created_at": now,
            "updated_at": now,
        }
    )
    logger.info("Initial administrator provisioned securely from environment configuration")
