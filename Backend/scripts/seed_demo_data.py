r"""
Demo & Sample Data Seeder for MCAET Academic Record Management System.

Usage:
    1. Ensure Backend/.env contains your real MONGODB_URL (and ADMIN_INITIAL_EMAIL / ADMIN_INITIAL_PASSWORD).
    2. Run:
       .\.venv\Scripts\python.exe scripts/seed_demo_data.py

All seeded accounts use clearly labeled `demo.*@mcaet.edu.in` test addresses
so real faculty directories are never fabricated.
"""

import asyncio
import sys
from pathlib import Path
from typing import Any, Dict

# Allow running directly from Backend/ or Backend/scripts/
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings
from app.core.security import hash_password, utc_now
from app.database.indexes import ensure_indexes
from app.database.mongodb import close_mongo_connection, connect_to_mongo, get_database
from app.database.seed import seed_institutional_config
from app.models.enums import (
    ApplicationStatus,
    NotificationCategory,
    ProfessorApprovalStatus,
    UserAccountStatus,
    UserRole,
    VerificationStatus,
)


async def seed_demo_records(db: Any) -> Dict[str, Any]:
    await ensure_indexes(db)
    await seed_institutional_config(db)

    now = utc_now()
    summary = {"users": 0, "professors": 0, "assignments": 0, "students": 0, "semesters": 0}

    # 1. Demo Approved Professor
    prof_email = "demo.prof@mcaet.edu.in"
    prof_user = await db["users"].find_one({"email": prof_email})
    if not prof_user:
        res = await db["users"].insert_one(
            {
                "email": prof_email,
                "full_name": "Demo Faculty Verifier",
                "password_hash": hash_password("DemoProf!123"),
                "role": UserRole.PROFESSOR.value,
                "status": UserAccountStatus.ACTIVE.value,
                "email_verified": True,
                "token_version": 0,
                "last_login_at": None,
                "created_at": now,
                "updated_at": now,
            }
        )
        prof_uid = res.inserted_id
        summary["users"] += 1
    else:
        prof_uid = prof_user["_id"]

    prof_doc = await db["professors"].find_one({"user_id": prof_uid})
    if not prof_doc:
        res = await db["professors"].insert_one(
            {
                "user_id": prof_uid,
                "full_name": "Demo Faculty Verifier",
                "official_email": prof_email,
                "employee_id": "DEMO-EMP-001",
                "designation": "Demo Verification Officer",
                "department_code": "AE",
                "mobile_number": "9000000001",
                "profile_photo_doc_id": None,
                "authorization_details": "Sample demo faculty account for testing verification workflow",
                "approval_status": ProfessorApprovalStatus.APPROVED.value,
                "rejection_reason": None,
                "approved_by": None,
                "approved_at": now,
                "created_at": now,
                "updated_at": now,
            }
        )
        prof_id = res.inserted_id
        summary["professors"] += 1
    else:
        prof_id = prof_doc["_id"]

    demo_scopes = [
        {"department_code": "AE", "programme_code": "BTECH_AE", "academic_year": 1, "section_name": "A"},
        {"department_code": "FMPE", "programme_code": "MTECH_FMPE", "academic_year": 1, "section_name": "A"},
        {"department_code": "SWCE", "programme_code": "PHD_SWCE", "academic_year": 1, "section_name": "A"},
    ]
    for scope in demo_scopes:
        existing_asgn = await db["professor_assignments"].find_one({"professor_user_id": prof_uid, **scope})
        if not existing_asgn:
            await db["professor_assignments"].insert_one(
                {
                    "professor_id": prof_id,
                    "professor_user_id": prof_uid,
                    **scope,
                    "is_active": True,
                    "assigned_by": None,
                    "created_at": now,
                    "updated_at": now,
                }
            )
            summary["assignments"] += 1

    # 2. Demo Students across key workflow states (UG, PG, PhD)
    demo_students = [
        {
            "email": "demo.student1@mcaet.edu.in",
            "full_name": "Aarav Verma (Demo)",
            "enrollment_number": "DEMO2026AE001",
            "department_code": "AE",
            "programme_code": "BTECH_AE",
            "programme_level": "UG",
            "admission_year": 2026,
            "current_academic_year": 1,
            "current_semester": 2,
            "section_name": "A",
            "application_status": ApplicationStatus.APPROVED.value,
            "father_name": "Rajesh Verma",
            "mother_name": "Sunita Verma",
            "mobile_number": "9000000101",
            "professor_remarks": "Verified all 10th, 12th, and Semester 1 records.",
            "admin_remarks": "Final institutional approval completed.",
            "phd_profile": None,
            "semesters": [
                {
                    "semester_number": 1,
                    "academic_session": "2026-27",
                    "examination_type": "Regular",
                    "result_declaration_date": "2026-12-01",
                    "sgpa": 8.65,
                    "cgpa": 8.65,
                    "result_status": "Pass",
                    "verification_status": VerificationStatus.APPROVED.value,
                    "is_locked": True,
                    "subjects": [
                        {"subject_name": "Engineering Mathematics I", "subject_code": "BS-101", "credits": 4, "max_marks": 100, "obtained_marks": 88, "grade": "A"},
                        {"subject_name": "Principles of Agricultural Engineering", "subject_code": "AE-102", "credits": 3, "max_marks": 100, "obtained_marks": 85, "grade": "A"},
                    ],
                }
            ],
        },
        {
            "email": "demo.student2@mcaet.edu.in",
            "full_name": "Priya Patel (Demo)",
            "enrollment_number": "DEMO2026FMPE002",
            "department_code": "FMPE",
            "programme_code": "MTECH_FMPE",
            "programme_level": "PG",
            "admission_year": 2026,
            "current_academic_year": 1,
            "current_semester": 1,
            "section_name": "A",
            "application_status": ApplicationStatus.PROFESSOR_REVIEW_PENDING.value,
            "father_name": "Dinesh Patel",
            "mother_name": "Kavita Patel",
            "mobile_number": "9000000102",
            "professor_remarks": None,
            "admin_remarks": None,
            "phd_profile": None,
            "semesters": [
                {
                    "semester_number": 1,
                    "academic_session": "2026-27",
                    "examination_type": "Regular",
                    "result_declaration_date": "2026-12-05",
                    "sgpa": 8.9,
                    "cgpa": 8.9,
                    "result_status": "Pass",
                    "verification_status": VerificationStatus.SUBMITTED.value,
                    "is_locked": False,
                    "subjects": [
                        {"subject_name": "Advanced Tractor & Power Systems", "subject_code": "FMPE-501", "credits": 4, "max_marks": 100, "obtained_marks": 90, "grade": "O"},
                    ],
                }
            ],
        },
        {
            "email": "demo.student3@mcaet.edu.in",
            "full_name": "Rohit Yadav (Demo)",
            "enrollment_number": "DEMO2026CSE003",
            "department_code": "CSE",
            "programme_code": "BTECH_CSE",
            "programme_level": "UG",
            "admission_year": 2026,
            "current_academic_year": 1,
            "current_semester": 1,
            "section_name": "A",
            "application_status": ApplicationStatus.CORRECTION_REQUIRED.value,
            "father_name": "Mahesh Yadav",
            "mother_name": "Rekha Yadav",
            "mobile_number": "9000000103",
            "professor_remarks": "Please re-upload clearer Class 12th marksheet.",
            "admin_remarks": None,
            "phd_profile": None,
            "semesters": [],
        },
        {
            "email": "demo.phd@mcaet.edu.in",
            "full_name": "Anjali Mishra (Demo PhD)",
            "enrollment_number": "DEMO2026PHD004",
            "department_code": "SWCE",
            "programme_code": "PHD_SWCE",
            "programme_level": "PHD",
            "admission_year": 2026,
            "current_academic_year": 1,
            "current_semester": 0,
            "section_name": "A",
            "application_status": ApplicationStatus.PROFESSOR_REVIEW_PENDING.value,
            "father_name": "Suresh Mishra",
            "mother_name": "Geeta Mishra",
            "mobile_number": "9000000104",
            "professor_remarks": None,
            "admin_remarks": None,
            "phd_profile": {
                "research_topic": "Watershed Hydrology & Micro-Irrigation Modeling in Eastern UP",
                "research_registration_number": "DEMO-PHD-SWCE-2026",
                "registration_date": "2026-08-10",
                "supervisor_name": "Demo Faculty Supervisor",
                "coursework_records": [
                    {"course_code": "SWCE-701", "course_title": "Research Methodology", "credits": 4, "grade": "A", "status": "Completed"}
                ],
                "progress_records": [
                    {"review_period": "2026-Q4", "summary": "Literature review and baseline catchment delineation completed."}
                ],
                "comprehensive_exam_status": "Cleared",
                "thesis_submission_status": "Synopsis Approved",
            },
            "semesters": [],
        },
    ]

    for item in demo_students:
        user_doc = await db["users"].find_one({"email": item["email"]})
        if not user_doc:
            u_res = await db["users"].insert_one(
                {
                    "email": item["email"],
                    "full_name": item["full_name"],
                    "password_hash": hash_password("DemoStud!123"),
                    "role": UserRole.STUDENT.value,
                    "status": UserAccountStatus.ACTIVE.value,
                    "email_verified": True,
                    "token_version": 0,
                    "last_login_at": None,
                    "created_at": now,
                    "updated_at": now,
                }
            )
            uid = u_res.inserted_id
            summary["users"] += 1
        else:
            uid = user_doc["_id"]

        stud_doc = await db["students"].find_one({"enrollment_number": item["enrollment_number"]})
        if not stud_doc:
            s_res = await db["students"].insert_one(
                {
                    "user_id": uid,
                    "full_name": item["full_name"],
                    "email": item["email"],
                    "enrollment_number": item["enrollment_number"],
                    "registration_number": f"REG-{item['enrollment_number']}",
                    "department_code": item["department_code"],
                    "programme_code": item["programme_code"],
                    "programme_level": item["programme_level"],
                    "admission_year": item["admission_year"],
                    "academic_session": "2026-27",
                    "current_academic_year": item["current_academic_year"],
                    "current_semester": item["current_semester"],
                    "section_name": item["section_name"],
                    "approval_status": "APPROVED",
                    "application_status": item["application_status"],
                    "personal_info": {
                        "full_name": item["full_name"],
                        "father_name": item["father_name"],
                        "mother_name": item["mother_name"],
                        "date_of_birth": "2004-06-15",
                        "gender": "Not Specified",
                        "mobile_number": item["mobile_number"],
                        "email": item["email"],
                        "permanent_address": "Akbarpur, Ambedkar Nagar, Uttar Pradesh",
                        "current_address": "MCAET Campus Hostel, Akbarpur",
                        "state": "Uttar Pradesh",
                        "district": "Ambedkar Nagar",
                        "pin_code": "224122",
                    },
                    "admission_info": {
                        "enrollment_number": item["enrollment_number"],
                        "department_code": item["department_code"],
                        "programme_code": item["programme_code"],
                        "admission_year": item["admission_year"],
                        "academic_session": "2026-27",
                        "current_academic_year": item["current_academic_year"],
                        "current_semester": item["current_semester"],
                        "section_name": item["section_name"],
                        "hostel_status": "Hosteller",
                    },
                    "tenth_info": {
                        "board_name": "UP Board",
                        "school_name": "Government Inter College",
                        "passing_year": 2020,
                        "roll_number": "1020304",
                        "total_marks": 600,
                        "obtained_marks": 528,
                        "percentage": 88.0,
                        "result_status": "Pass",
                    },
                    "twelfth_info": {
                        "board_name": "UP Board",
                        "school_name": "Government Inter College",
                        "stream": "PCM",
                        "passing_year": 2022,
                        "roll_number": "2030405",
                        "total_marks": 500,
                        "obtained_marks": 430,
                        "percentage": 86.0,
                        "result_status": "Pass",
                    },
                    "phd_profile": item["phd_profile"],
                    "verification_summary": {
                        "personal": "approved" if item["application_status"] == "approved" else "pending",
                        "admission": "approved" if item["application_status"] == "approved" else "pending",
                        "tenth": "approved" if item["application_status"] == "approved" else "pending",
                        "twelfth": "approved" if item["application_status"] == "approved" else "pending",
                        "qualifications": "pending",
                        "semesters": "approved" if item["application_status"] == "approved" else "pending",
                        "phd_profile": "pending" if item["programme_level"] == "PHD" else "not_applicable",
                    },
                    "professor_remarks": item["professor_remarks"],
                    "admin_remarks": item["admin_remarks"],
                    "submitted_at": now,
                    "created_at": now,
                    "updated_at": now,
                }
            )
            sid = s_res.inserted_id
            summary["students"] += 1

            await db["notifications"].insert_one(
                {
                    "user_id": uid,
                    "title": "Demo Account Ready",
                    "message": f"Welcome {item['full_name']}! Current status: {item['application_status']}.",
                    "category": NotificationCategory.SYSTEM.value,
                    "is_read": False,
                    "related_entity_type": "student",
                    "related_entity_id": str(sid),
                    "created_at": now,
                }
            )

            for sem in item["semesters"]:
                sem_res = await db["semester_results"].insert_one(
                    {
                        "student_id": sid,
                        "user_id": uid,
                        "programme_code": item["programme_code"],
                        "semester_number": sem["semester_number"],
                        "academic_session": sem["academic_session"],
                        "examination_type": sem["examination_type"],
                        "result_declaration_date": sem["result_declaration_date"],
                        "sgpa": sem["sgpa"],
                        "cgpa": sem["cgpa"],
                        "result_status": sem["result_status"],
                        "marksheet_doc_id": None,
                        "verification_status": sem["verification_status"],
                        "is_locked": sem["is_locked"],
                        "remarks": None,
                        "verified_by": prof_uid if sem["is_locked"] else None,
                        "verified_at": now if sem["is_locked"] else None,
                        "created_at": now,
                        "updated_at": now,
                    }
                )
                sem_id = sem_res.inserted_id
                summary["semesters"] += 1
                await db["semester_subjects"].insert_many(
                    [
                        {
                            "semester_result_id": sem_id,
                            "student_id": sid,
                            **sub,
                            "created_at": now,
                            "updated_at": now,
                        }
                        for sub in sem["subjects"]
                    ]
                )

    return summary


async def main() -> None:
    settings = get_settings()
    if settings.MONGODB_URL == "mongodb://localhost:27017" and not (BACKEND_DIR / ".env").exists():
        print("ERROR: Backend/.env not found. Copy Backend/.env.example to Backend/.env and set your MongoDB Atlas MONGODB_URL first.")
        sys.exit(1)

    await connect_to_mongo()
    try:
        db = get_database()
        summary = await seed_demo_records(db)
        print("Demo seed completed:", summary)
    finally:
        await close_mongo_connection()


if __name__ == "__main__":
    asyncio.run(main())
