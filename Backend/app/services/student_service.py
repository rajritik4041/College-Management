from typing import Any, Dict, List

from app.core.exceptions import AppException, ForbiddenException, NotFoundException
from app.core.security import utc_now
from app.models.enums import ApplicationStatus, NotificationCategory, VerificationStatus
from app.schemas.academic import (
    SemesterAdvanceSchema,
    SemesterCorrectionRequestCreate,
    SemesterUpdateSchema,
)
from app.schemas.student import (
    AdmissionInfoSchema,
    ClassTenthInfoSchema,
    ClassTwelfthInfoSchema,
    PersonalInfoSchema,
    PhdProfileSchema,
    PreviousQualificationCreateSchema,
    StudentProfilePermittedUpdateSchema,
)
from app.services.audit_service import log_audit_event, record_approval_history
from app.services.email_service import email_service
from app.services.notification_service import create_notification, notify_admins
from app.services.profile_completion_service import compute_profile_completion
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class StudentService:
    EDITABLE_STATES = {
        ApplicationStatus.PROFILE_INCOMPLETE.value,
        ApplicationStatus.CORRECTION_REQUIRED.value,
    }

    async def get_full_profile(self, db: Any, student: Dict[str, Any]) -> Dict[str, Any]:
        qualifications = await db["academic_qualifications"].find({"student_id": student["_id"]}).sort("passing_year", -1).to_list(length=20)
        semesters = await db["semester_results"].find({"student_id": student["_id"]}).sort("semester_number", 1).to_list(length=20)
        for sem in semesters:
            subjects = await db["semester_subjects"].find({"semester_result_id": sem["_id"]}).to_list(length=50)
            sem["subjects"] = serialize_list(subjects)

        documents = await db["documents"].find({"student_id": student["_id"], "is_active": True}).sort("created_at", -1).to_list(length=50)
        history = await db["approval_history"].find({"entity_id": str(student["_id"])}).sort("created_at", -1).to_list(length=50)
        corrections = await db["correction_requests"].find({"student_id": student["_id"]}).sort("created_at", -1).to_list(length=30)
        verifications = await db["verification_records"].find({"student_id": student["_id"]}).sort("created_at", -1).to_list(length=50)
        sem_history = await db["semester_history"].find({"student_id": student["_id"]}).sort("created_at", -1).to_list(length=50)

        profile_completion = await compute_profile_completion(db, student)

        return {
            "student": serialize_doc(student),
            "previous_qualifications": serialize_list(qualifications),
            "semester_results": serialize_list(semesters),
            "semester_history": serialize_list(sem_history),
            "documents": serialize_list(documents),
            "approval_history": serialize_list(history),
            "correction_requests": serialize_list(corrections),
            "verification_records": serialize_list(verifications),
            "profile_completion": profile_completion,
        }

    def _assert_wizard_editable(self, student: Dict[str, Any]) -> None:
        if student.get("application_status") not in self.EDITABLE_STATES:
            raise ForbiddenException(
                "Academic registration details cannot be edited directly in the current workflow state. "
                "Use the correction request workflow if changes are needed.",
                code="RECORD_LOCKED",
            )

    async def save_personal_info(self, db: Any, student: Dict[str, Any], payload: PersonalInfoSchema) -> Dict[str, Any]:
        self._assert_wizard_editable(student)
        now = utc_now()
        data = payload.model_dump()
        await db["students"].update_one(
            {"_id": student["_id"]},
            {
                "$set": {
                    "full_name": payload.full_name.strip(),
                    "personal_info": data,
                    "updated_at": now,
                }
            },
        )
        await db["users"].update_one({"_id": student["user_id"]}, {"$set": {"full_name": payload.full_name.strip(), "updated_at": now}})
        updated = await db["students"].find_one({"_id": student["_id"]})
        return serialize_doc(updated)

    async def save_admission_info(self, db: Any, student: Dict[str, Any], payload: AdmissionInfoSchema) -> Dict[str, Any]:
        self._assert_wizard_editable(student)
        dept = await db["departments"].find_one({"code": payload.department_code, "is_active": True})
        if not dept:
            raise AppException("Invalid or inactive department", status_code=400, code="INVALID_DEPARTMENT")
        prog = await db["programmes"].find_one({"code": payload.programme_code, "is_active": True})
        if not prog:
            raise AppException("Invalid or inactive programme", status_code=400, code="INVALID_PROGRAMME")

        if payload.enrollment_number != student["enrollment_number"]:
            clash = await db["students"].find_one({"enrollment_number": payload.enrollment_number, "_id": {"$ne": student["_id"]}})
            if clash:
                raise AppException("Enrollment number already exists", status_code=409, code="DUPLICATE_ENROLLMENT")

        now = utc_now()
        data = payload.model_dump()
        await db["students"].update_one(
            {"_id": student["_id"]},
            {
                "$set": {
                    "enrollment_number": payload.enrollment_number,
                    "registration_number": payload.registration_number,
                    "department_code": payload.department_code,
                    "programme_code": payload.programme_code,
                    "programme_level": prog["level"],
                    "admission_year": payload.admission_year,
                    "academic_session": payload.academic_session,
                    "current_academic_year": payload.current_academic_year,
                    "current_semester": payload.current_semester,
                    "section_name": payload.section_name,
                    "admission_info": data,
                    "phd_profile": student.get("phd_profile") or {} if prog["level"] == "PHD" else None,
                    "updated_at": now,
                }
            },
        )
        updated = await db["students"].find_one({"_id": student["_id"]})
        return serialize_doc(updated)

    async def save_tenth_info(self, db: Any, student: Dict[str, Any], payload: ClassTenthInfoSchema) -> Dict[str, Any]:
        self._assert_wizard_editable(student)
        now = utc_now()
        await db["students"].update_one(
            {"_id": student["_id"]},
            {"$set": {"tenth_info": payload.model_dump(), "updated_at": now}},
        )
        return serialize_doc(await db["students"].find_one({"_id": student["_id"]}))

    async def save_twelfth_info(self, db: Any, student: Dict[str, Any], payload: ClassTwelfthInfoSchema) -> Dict[str, Any]:
        self._assert_wizard_editable(student)
        now = utc_now()
        await db["students"].update_one(
            {"_id": student["_id"]},
            {"$set": {"twelfth_info": payload.model_dump(), "updated_at": now}},
        )
        return serialize_doc(await db["students"].find_one({"_id": student["_id"]}))

    async def add_previous_qualification(
        self, db: Any, student: Dict[str, Any], payload: PreviousQualificationCreateSchema
    ) -> Dict[str, Any]:
        self._assert_wizard_editable(student)
        now = utc_now()
        doc = {
            "student_id": student["_id"],
            "user_id": student["user_id"],
            **payload.model_dump(),
            "verification_status": VerificationStatus.PENDING.value,
            "remarks": None,
            "verified_by": None,
            "verified_at": None,
            "created_at": now,
            "updated_at": now,
        }
        res = await db["academic_qualifications"].insert_one(doc)
        created = await db["academic_qualifications"].find_one({"_id": res.inserted_id})
        return serialize_doc(created)

    async def delete_previous_qualification(self, db: Any, student: Dict[str, Any], qual_id: str) -> None:
        self._assert_wizard_editable(student)
        qid = to_object_id(qual_id)
        if qid is None:
            raise NotFoundException("Qualification not found")
        qual = await db["academic_qualifications"].find_one({"_id": qid, "student_id": student["_id"]})
        if not qual:
            raise NotFoundException("Qualification not found")
        if qual.get("verification_status") == VerificationStatus.APPROVED.value:
            raise ForbiddenException("Verified qualification cannot be deleted")
        await db["academic_qualifications"].delete_one({"_id": qid})

    async def save_phd_profile(self, db: Any, student: Dict[str, Any], payload: PhdProfileSchema) -> Dict[str, Any]:
        if student.get("programme_level") != "PHD":
            raise AppException("PhD research academic profile applies only to PhD students", status_code=400, code="NOT_PHD_PROGRAMME")
        self._assert_wizard_editable(student)
        now = utc_now()
        await db["students"].update_one(
            {"_id": student["_id"]},
            {"$set": {"phd_profile": payload.model_dump(), "updated_at": now}},
        )
        return serialize_doc(await db["students"].find_one({"_id": student["_id"]}))

    async def update_permitted_profile(
        self, db: Any, student: Dict[str, Any], payload: StudentProfilePermittedUpdateSchema
    ) -> Dict[str, Any]:
        updates: Dict[str, Any] = {"updated_at": utc_now()}
        p_info = dict(student.get("personal_info") or {})
        a_info = dict(student.get("admission_info") or {})

        if payload.mobile_number is not None:
            p_info["mobile_number"] = payload.mobile_number
        if payload.alternate_mobile_number is not None:
            p_info["alternate_mobile_number"] = payload.alternate_mobile_number
        if payload.current_address is not None:
            p_info["current_address"] = payload.current_address
        if payload.profile_photo_doc_id is not None:
            p_info["profile_photo_doc_id"] = payload.profile_photo_doc_id
        if payload.hostel_status is not None:
            a_info["hostel_status"] = payload.hostel_status

        updates["personal_info"] = p_info
        updates["admission_info"] = a_info
        await db["students"].update_one({"_id": student["_id"]}, {"$set": updates})
        return serialize_doc(await db["students"].find_one({"_id": student["_id"]}))

    async def submit_application(self, db: Any, user: Dict[str, Any], student: Dict[str, Any]) -> Dict[str, Any]:
        current_status = student.get("application_status")
        if current_status not in self.EDITABLE_STATES:
            raise AppException(
                f"Application cannot be submitted from status '{current_status}'",
                status_code=400,
                code="INVALID_SUBMISSION_STATE",
            )

        p_info = student.get("personal_info") or {}
        if not p_info.get("father_name") or not p_info.get("mobile_number") or not p_info.get("permanent_address"):
            raise AppException("Please complete Personal Information before submitting", status_code=400, code="INCOMPLETE_PERSONAL_INFO")

        if not student.get("tenth_info") or not student.get("twelfth_info"):
            raise AppException("Please complete Class 10th and 12th academic details before submitting", status_code=400, code="INCOMPLETE_SCHOOL_INFO")

        now = utc_now()
        new_status = ApplicationStatus.PROFESSOR_REVIEW_PENDING.value
        await db["students"].update_one(
            {"_id": student["_id"]},
            {
                "$set": {
                    "application_status": new_status,
                    "submitted_at": now,
                    "updated_at": now,
                }
            },
        )
        await record_approval_history(
            db,
            entity_type="student_application",
            entity_id=str(student["_id"]),
            from_status=current_status,
            to_status=new_status,
            actor_user_id=str(user["_id"]),
            actor_role="student",
            remarks="Student submitted academic record application for professor verification",
        )

        # Notify assigned professors matching department/programme/year/section
        assignments = await db["professor_assignments"].find(
            {
                "department_code": student["department_code"],
                "is_active": True,
            }
        ).to_list(length=50)
        notified_prof_users = set()
        for asgn in assignments:
            if asgn.get("programme_code") and asgn["programme_code"] != student["programme_code"]:
                continue
            if asgn.get("academic_year") and int(asgn["academic_year"]) != int(student["current_academic_year"]):
                continue
            if asgn.get("section_name") and asgn["section_name"] != student["section_name"]:
                continue
            uid_str = str(asgn["professor_user_id"])
            if uid_str not in notified_prof_users:
                notified_prof_users.add(uid_str)
                await create_notification(
                    db,
                    user_id=asgn["professor_user_id"],
                    title="New Student Submission for Verification",
                    message=f"{student['full_name']} ({student['enrollment_number']}) submitted records for review.",
                    category=NotificationCategory.VERIFICATION,
                    related_entity_type="student",
                    related_entity_id=str(student["_id"]),
                )

        if not notified_prof_users:
            await notify_admins(
                db,
                title="Student Submission Awaiting Professor Assignment",
                message=f"{student['full_name']} ({student['department_code']}) submitted records, but no professor is assigned to that scope yet.",
                category=NotificationCategory.VERIFICATION,
                related_entity_type="student",
                related_entity_id=str(student["_id"]),
            )

        await create_notification(
            db,
            user_id=user["_id"],
            title="Application Submitted",
            message="Your academic profile and records have been submitted for faculty verification.",
            category=NotificationCategory.REGISTRATION,
            related_entity_type="student",
            related_entity_id=str(student["_id"]),
        )
        await email_service.send_student_record_submission(
            user["email"], student["full_name"], student["enrollment_number"]
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="student",
            action="student_application_submitted",
            resource_type="student",
            resource_id=str(student["_id"]),
        )
        return serialize_doc(await db["students"].find_one({"_id": student["_id"]}))

    async def create_correction_request(
        self, db: Any, user: Dict[str, Any], student: Dict[str, Any], payload: SemesterCorrectionRequestCreate
    ) -> Dict[str, Any]:
        now = utc_now()
        doc = {
            "student_id": student["_id"],
            "user_id": user["_id"],
            "target_type": payload.target_type,
            "target_id": payload.target_id,
            "reason": payload.reason,
            "requested_changes": payload.requested_changes,
            "supporting_doc_id": payload.supporting_doc_id,
            "status": "pending",
            "requested_by_role": "student",
            "reviewed_by": None,
            "review_remarks": None,
            "created_at": now,
            "updated_at": now,
        }
        res = await db["correction_requests"].insert_one(doc)
        await notify_admins(
            db,
            title="New Student Correction Request",
            message=f"{student['full_name']} ({student['enrollment_number']}) requested a correction on {payload.target_type}.",
            category=NotificationCategory.CORRECTION,
            related_entity_type="correction_request",
            related_entity_id=str(res.inserted_id),
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="student",
            action="correction_request_created",
            resource_type="correction_request",
            resource_id=str(res.inserted_id),
            details={"target_type": payload.target_type},
        )
        return serialize_doc(await db["correction_requests"].find_one({"_id": res.inserted_id}))

    async def advance_to_next_semester(
        self, db: Any, user: Dict[str, Any], student: Dict[str, Any], payload: SemesterAdvanceSchema
    ) -> Dict[str, Any]:
        programme = await db["programmes"].find_one({"code": student["programme_code"]})
        if not programme or programme["level"] == "PHD" or int(programme.get("total_semesters", 0)) == 0:
            raise AppException(
                "Semester progression is not applicable to PhD research programmes.",
                status_code=400,
                code="PHD_NO_SEMESTER_PROGRESSION",
            )
        curr_sem = int(student.get("current_semester") or 1)
        max_sem = int(programme["total_semesters"])
        if curr_sem >= max_sem:
            raise AppException(
                f"You are already in the final configured semester ({max_sem}) for {programme['name']}.",
                status_code=400,
                code="FINAL_SEMESTER_REACHED",
            )
        next_sem = curr_sem + 1
        next_year = max(1, (next_sem + 1) // 2)
        now = utc_now()
        a_info = dict(student.get("admission_info") or {})
        a_info["current_semester"] = next_sem
        a_info["current_academic_year"] = next_year

        await db["students"].update_one(
            {"_id": student["_id"]},
            {
                "$set": {
                    "current_semester": next_sem,
                    "current_academic_year": next_year,
                    "admission_info": a_info,
                    "updated_at": now,
                }
            },
        )
        await db["semester_history"].insert_one(
            {
                "student_id": student["_id"],
                "user_id": user["_id"],
                "from_semester": curr_sem,
                "to_semester": next_sem,
                "academic_session": student.get("academic_session"),
                "action": "move_next",
                "actor_user_id": user["_id"],
                "actor_role": user["role"],
                "remarks": payload.remarks or f"Progressed from Semester {curr_sem} to Semester {next_sem}",
                "created_at": now,
            }
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user["role"],
            action="student_semester_advanced",
            resource_type="student",
            resource_id=str(student["_id"]),
            details={"from_semester": curr_sem, "to_semester": next_sem},
        )
        return await self.get_full_profile(db, await db["students"].find_one({"_id": student["_id"]}))

    async def update_semester(
        self, db: Any, user: Dict[str, Any], student: Dict[str, Any], payload: SemesterUpdateSchema
    ) -> Dict[str, Any]:
        programme = await db["programmes"].find_one({"code": student["programme_code"]})
        if not programme or programme["level"] == "PHD" or int(programme.get("total_semesters", 0)) == 0:
            raise AppException("Semester editing is not applicable to PhD programmes.", status_code=400, code="PHD_NO_SEMESTER_PROGRESSION")
        max_sem = int(programme["total_semesters"])
        if payload.new_semester < 1 or payload.new_semester > max_sem:
            raise AppException(f"Semester must be between 1 and {max_sem}.", status_code=400, code="SEMESTER_OUT_OF_RANGE")

        curr_sem = int(student.get("current_semester") or 1)
        if abs(payload.new_semester - curr_sem) > 1:
            raise AppException(
                f"Invalid semester jump from Semester {curr_sem} to Semester {payload.new_semester}. Advance one semester at a time.",
                status_code=400,
                code="INVALID_SEMESTER_JUMP",
            )

        next_year = max(1, (payload.new_semester + 1) // 2)
        now = utc_now()
        a_info = dict(student.get("admission_info") or {})
        a_info["current_semester"] = payload.new_semester
        a_info["current_academic_year"] = next_year
        if payload.academic_session:
            a_info["academic_session"] = payload.academic_session

        updates: Dict[str, Any] = {
            "current_semester": payload.new_semester,
            "current_academic_year": next_year,
            "admission_info": a_info,
            "updated_at": now,
        }
        if payload.academic_session:
            updates["academic_session"] = payload.academic_session

        await db["students"].update_one({"_id": student["_id"]}, {"$set": updates})
        await db["semester_history"].insert_one(
            {
                "student_id": student["_id"],
                "user_id": user["_id"],
                "from_semester": curr_sem,
                "to_semester": payload.new_semester,
                "academic_session": payload.academic_session or student.get("academic_session"),
                "action": "edit_semester",
                "actor_user_id": user["_id"],
                "actor_role": user["role"],
                "remarks": payload.reason or f"Updated current semester from {curr_sem} to {payload.new_semester}",
                "created_at": now,
            }
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user["role"],
            action="student_semester_updated",
            resource_type="student",
            resource_id=str(student["_id"]),
            details={"from_semester": curr_sem, "to_semester": payload.new_semester},
        )
        return await self.get_full_profile(db, await db["students"].find_one({"_id": student["_id"]}))

    async def get_semester_history(self, db: Any, student_id: Any) -> List[Dict[str, Any]]:
        rows = await db["semester_history"].find({"student_id": student_id}).sort("created_at", -1).to_list(length=50)
        return serialize_list(rows)


student_service = StudentService()
