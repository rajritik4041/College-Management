from typing import Any, Dict, List

from app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from app.core.security import utc_now
from app.models.enums import NotificationCategory, VerificationStatus
from app.schemas.academic import SemesterResultCreateSchema
from app.services.audit_service import log_audit_event
from app.services.notification_service import create_notification
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class AcademicService:
    async def get_public_catalog(self, db: Any) -> Dict[str, Any]:
        departments = await db["departments"].find({"is_active": True}).sort("code", 1).to_list(length=50)
        programmes = await db["programmes"].find({"is_active": True}).sort("code", 1).to_list(length=100)
        sessions = await db["academic_sessions"].find({"is_active": True}).sort("start_year", -1).to_list(length=30)
        sections = await db["sections"].find({"is_active": True}).sort("name", 1).to_list(length=200)

        inst_setting = await db["system_settings"].find_one({"key": "institution_info"})
        admin_ref = await db["system_settings"].find_one({"key": "public_administration_reference"})
        faculty_ref = await db["system_settings"].find_one({"key": "public_faculty_directory_reference"})

        return {
            "institution": inst_setting["value"] if inst_setting else {},
            "administration_reference": admin_ref["value"] if admin_ref else [],
            "faculty_directory_reference": faculty_ref["value"] if faculty_ref else [],
            "departments": serialize_list(departments),
            "programmes": serialize_list(programmes),
            "academic_sessions": serialize_list(sessions),
            "sections": serialize_list(sections),
        }

    async def upsert_semester_result(
        self,
        db: Any,
        user: Dict[str, Any],
        student: Dict[str, Any],
        payload: SemesterResultCreateSchema,
    ) -> Dict[str, Any]:
        programme = await db["programmes"].find_one({"code": student["programme_code"]})
        if not programme:
            raise AppException("Student programme configuration not found", status_code=400, code="PROGRAMME_NOT_FOUND")

        if programme["level"] == "PHD" or int(programme.get("total_semesters", 0)) == 0:
            raise AppException(
                "PhD students use the Research Academic Profile instead of semester marksheets.",
                status_code=400,
                code="PHD_NO_SEMESTER_STRUCTURE",
            )

        max_sems = int(programme["total_semesters"])
        if payload.semester_number > max_sems:
            raise AppException(
                f"Semester number {payload.semester_number} exceeds configured {max_sems} semesters for {programme['name']}",
                status_code=400,
                code="SEMESTER_OUT_OF_RANGE",
            )

        # Enforce mandatory uploaded semester marksheet belonging to this student
        doc_oid = to_object_id(payload.marksheet_doc_id)
        if doc_oid is None:
            raise AppException(
                "Original semester marksheet must be uploaded before submitting semester results.",
                status_code=400,
                code="MARKSHEET_REQUIRED",
            )
        marksheet_doc = await db["documents"].find_one(
            {"_id": doc_oid, "owner_user_id": user["_id"], "is_active": True}
        )
        if not marksheet_doc:
            raise AppException(
                "Referenced semester marksheet document was not found or does not belong to you.",
                status_code=400,
                code="MARKSHEET_REQUIRED",
            )

        existing = await db["semester_results"].find_one(
            {
                "student_id": student["_id"],
                "semester_number": payload.semester_number,
                "examination_type": payload.examination_type,
                "academic_session": payload.academic_session,
            }
        )

        if existing and (
            existing.get("is_locked")
            or existing.get("verification_status") == VerificationStatus.APPROVED.value
        ):
            raise ForbiddenException(
                "Verified semester results cannot be modified directly. Submit a correction request instead.",
                code="SEMESTER_RESULT_LOCKED",
            )

        now = utc_now()
        result_fields = {
            "student_id": student["_id"],
            "user_id": user["_id"],
            "programme_code": student["programme_code"],
            "semester_number": payload.semester_number,
            "academic_session": payload.academic_session,
            "examination_type": payload.examination_type,
            "result_declaration_date": payload.result_declaration_date,
            "sgpa": payload.sgpa,
            "cgpa": payload.cgpa,
            "result_status": payload.result_status,
            "marksheet_doc_id": str(marksheet_doc["_id"]),
            "marksheet_public_id": marksheet_doc.get("cloudinary_public_id"),
            "verification_status": VerificationStatus.SUBMITTED.value,
            "is_locked": False,
            "remarks": None,
            "verified_by": None,
            "verified_at": None,
            "updated_at": now,
        }

        if existing:
            sem_id = existing["_id"]
            await db["semester_results"].update_one({"_id": sem_id}, {"$set": result_fields})
            await db["semester_subjects"].delete_many({"semester_result_id": sem_id})
        else:
            result_fields["created_at"] = now
            res = await db["semester_results"].insert_one(result_fields)
            sem_id = res.inserted_id

        subject_docs = [
            {
                "semester_result_id": sem_id,
                "student_id": student["_id"],
                "subject_name": s.subject_name.strip(),
                "subject_code": s.subject_code.strip().upper(),
                "credits": s.credits,
                "max_marks": s.max_marks,
                "obtained_marks": s.obtained_marks,
                "grade": s.grade.strip().upper(),
                "created_at": now,
                "updated_at": now,
            }
            for s in payload.subjects
        ]
        if subject_docs:
            await db["semester_subjects"].insert_many(subject_docs)

        # Notify assigned professors
        assignments = await db["professor_assignments"].find(
            {"department_code": student["department_code"], "is_active": True}
        ).to_list(length=50)
        for asgn in assignments:
            if asgn.get("programme_code") and asgn["programme_code"] != student["programme_code"]:
                continue
            if asgn.get("academic_year") and int(asgn["academic_year"]) != int(student["current_academic_year"]):
                continue
            if asgn.get("section_name") and asgn["section_name"] != student["section_name"]:
                continue
            await create_notification(
                db,
                user_id=asgn["professor_user_id"],
                title=f"Semester {payload.semester_number} Result Submitted",
                message=f"{student['full_name']} ({student['enrollment_number']}) submitted Semester {payload.semester_number} result.",
                category=NotificationCategory.VERIFICATION,
                related_entity_type="semester_result",
                related_entity_id=str(sem_id),
            )

        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="student",
            action="semester_result_submitted",
            resource_type="semester_result",
            resource_id=str(sem_id),
            details={"semester_number": payload.semester_number, "sgpa": payload.sgpa},
        )
        return await self.get_semester_detail(db, sem_id)

    async def get_semester_detail(self, db: Any, sem_id: Any) -> Dict[str, Any]:
        oid = to_object_id(sem_id)
        if oid is None:
            raise NotFoundException("Semester result not found")
        sem = await db["semester_results"].find_one({"_id": oid})
        if not sem:
            raise NotFoundException("Semester result not found")
        subjects = await db["semester_subjects"].find({"semester_result_id": oid}).to_list(length=50)
        result = serialize_doc(sem)
        result["subjects"] = serialize_list(subjects)
        return result

    async def list_student_semesters(self, db: Any, student_id: Any) -> List[Dict[str, Any]]:
        semesters = await db["semester_results"].find({"student_id": student_id}).sort("semester_number", 1).to_list(length=30)
        output: List[Dict[str, Any]] = []
        for sem in semesters:
            subjects = await db["semester_subjects"].find({"semester_result_id": sem["_id"]}).to_list(length=50)
            s_doc = serialize_doc(sem)
            s_doc["subjects"] = serialize_list(subjects)
            output.append(s_doc)
        return output


academic_service = AcademicService()
