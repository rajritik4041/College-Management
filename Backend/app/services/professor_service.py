from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ForbiddenException, NotFoundException
from app.core.permissions import student_matches_assignments
from app.core.security import utc_now
from app.models.enums import (
    AccountApprovalStatus,
    ApplicationStatus,
    NotificationCategory,
    VerificationStatus,
)
from app.schemas.professor import ProfessorProfileUpdateSchema, VerificationDecisionSchema
from app.services.audit_service import log_audit_event, record_approval_history
from app.services.email_service import email_service
from app.services.notification_service import create_notification, notify_admins
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class ProfessorService:
    async def get_dashboard(self, db: Any, professor: Dict[str, Any], assignments: List[Dict[str, Any]]) -> Dict[str, Any]:
        scope_filter = self._build_assignment_mongo_filter(assignments)
        if scope_filter is None:
            stats = {"total_assigned_students": 0, "pending_verification": 0, "professor_approved": 0, "correction_required": 0, "rejected": 0}
        else:
            total = await db["students"].count_documents(scope_filter)
            pending = await db["students"].count_documents(
                {**scope_filter, "application_status": {"$in": [ApplicationStatus.SUBMITTED.value, ApplicationStatus.PROFESSOR_REVIEW_PENDING.value]}}
            )
            approved = await db["students"].count_documents(
                {**scope_filter, "application_status": {"$in": [ApplicationStatus.PROFESSOR_APPROVED.value, ApplicationStatus.ADMIN_REVIEW_PENDING.value, ApplicationStatus.APPROVED.value]}}
            )
            correction = await db["students"].count_documents(
                {**scope_filter, "application_status": ApplicationStatus.CORRECTION_REQUIRED.value}
            )
            rejected = await db["students"].count_documents(
                {**scope_filter, "application_status": ApplicationStatus.REJECTED.value}
            )
            stats = {
                "total_assigned_students": total,
                "pending_verification": pending,
                "professor_approved": approved,
                "correction_required": correction,
                "rejected": rejected,
            }

        recent_verifications = await db["verification_records"].find(
            {"reviewer_user_id": professor["user_id"]}
        ).sort("created_at", -1).limit(15).to_list(length=15)

        return {
            "professor": serialize_doc(professor),
            "assignments": serialize_list(assignments),
            "statistics": stats,
            "recent_verifications": serialize_list(recent_verifications),
        }

    def _build_assignment_mongo_filter(self, assignments: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
        clauses: List[Dict[str, Any]] = []
        for asgn in assignments:
            if not asgn.get("is_active", True):
                continue
            clause: Dict[str, Any] = {"department_code": asgn["department_code"]}
            if asgn.get("programme_code"):
                clause["programme_code"] = asgn["programme_code"]
            if asgn.get("academic_year"):
                clause["current_academic_year"] = int(asgn["academic_year"])
            if asgn.get("section_name"):
                clause["section_name"] = asgn["section_name"]
            clauses.append(clause)
        if not clauses:
            return None
        return {"$or": clauses} if len(clauses) > 1 else clauses[0]

    async def list_assigned_students(
        self,
        db: Any,
        assignments: List[Dict[str, Any]],
        *,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        academic_year: Optional[int] = None,
        semester: Optional[int] = None,
        section_name: Optional[str] = None,
        status_filter: Optional[str] = None,
        approval_status: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Dict[str, Any]:
        base_filter = self._build_assignment_mongo_filter(assignments)
        if base_filter is None:
            return {"items": [], "total": 0, "page": page, "page_size": page_size}

        filters: List[Dict[str, Any]] = [base_filter]
        if department_code:
            filters.append({"department_code": department_code.strip().upper()})
        if programme_code:
            filters.append({"programme_code": programme_code.strip().upper()})
        if academic_year:
            filters.append({"current_academic_year": academic_year})
        if semester:
            filters.append({"current_semester": semester})
        if section_name:
            filters.append({"section_name": section_name.strip().upper()})
        if status_filter:
            filters.append({"application_status": status_filter})
        if approval_status:
            filters.append({"approval_status": approval_status})
        if search:
            q = search.strip()
            filters.append(
                {
                    "$or": [
                        {"full_name": {"$regex": q, "$options": "i"}},
                        {"enrollment_number": {"$regex": q, "$options": "i"}},
                        {"email": {"$regex": q, "$options": "i"}},
                    ]
                }
            )

        query = {"$and": filters} if len(filters) > 1 else filters[0]
        total = await db["students"].count_documents(query)
        skip = (page - 1) * page_size
        students = await db["students"].find(query).sort("updated_at", -1).skip(skip).limit(page_size).to_list(length=page_size)
        return {
            "items": serialize_list(students),
            "total": total,
            "page": page,
            "page_size": page_size,
        }

    async def get_student_detail_for_professor(
        self, db: Any, assignments: List[Dict[str, Any]], student_id: str
    ) -> Dict[str, Any]:
        sid = to_object_id(student_id)
        if sid is None:
            raise NotFoundException("Student record not found")
        student = await db["students"].find_one({"_id": sid})
        if not student:
            raise NotFoundException("Student record not found")

        if not student_matches_assignments(student, assignments):
            raise ForbiddenException(
                "Access denied: student is outside your authorized department/programme/year/section assignments.",
                code="OUTSIDE_ASSIGNMENT_SCOPE",
            )

        qualifications = await db["academic_qualifications"].find({"student_id": sid}).to_list(length=20)
        semesters = await db["semester_results"].find({"student_id": sid}).sort("semester_number", 1).to_list(length=20)
        for sem in semesters:
            subjects = await db["semester_subjects"].find({"semester_result_id": sem["_id"]}).to_list(length=50)
            sem["subjects"] = serialize_list(subjects)
        documents = await db["documents"].find({"student_id": sid, "is_active": True}).sort("created_at", -1).to_list(length=50)
        verifications = await db["verification_records"].find({"student_id": sid}).sort("created_at", -1).to_list(length=50)

        return {
            "student": serialize_doc(student),
            "previous_qualifications": serialize_list(qualifications),
            "semester_results": serialize_list(semesters),
            "documents": serialize_list(documents),
            "verification_records": serialize_list(verifications),
        }

    async def verify_student_record(
        self,
        db: Any,
        *,
        user: Dict[str, Any],
        assignments: List[Dict[str, Any]],
        student_id: str,
        payload: VerificationDecisionSchema,
    ) -> Dict[str, Any]:
        sid = to_object_id(student_id)
        if sid is None:
            raise NotFoundException("Student record not found")
        student = await db["students"].find_one({"_id": sid})
        if not student:
            raise NotFoundException("Student record not found")

        if not student_matches_assignments(student, assignments):
            raise ForbiddenException(
                "You cannot verify students outside your authorized department, programme, year, or section.",
                code="OUTSIDE_ASSIGNMENT_SCOPE",
            )

        if payload.decision in ("rejected", "correction_required") and not payload.remarks.strip():
            raise AppException("Remarks are required when rejecting or requesting corrections", status_code=400, code="REMARKS_REQUIRED")

        now = utc_now()
        target_type = payload.target_type
        decision = payload.decision

        if target_type == "semester":
            if not payload.target_id:
                raise AppException("target_id is required for semester verification", status_code=400, code="TARGET_ID_REQUIRED")
            sem_oid = to_object_id(payload.target_id)
            sem = await db["semester_results"].find_one({"_id": sem_oid, "student_id": sid})
            if not sem:
                raise NotFoundException("Semester result not found")
            new_sem_status = (
                VerificationStatus.APPROVED.value
                if decision == "approved"
                else (VerificationStatus.REJECTED.value if decision == "rejected" else VerificationStatus.CORRECTION_REQUIRED.value)
            )
            await db["semester_results"].update_one(
                {"_id": sem_oid},
                {
                    "$set": {
                        "verification_status": new_sem_status,
                        "is_locked": decision == "approved",
                        "remarks": payload.remarks,
                        "verified_by": user["_id"],
                        "verified_at": now,
                        "updated_at": now,
                    }
                },
            )
        elif target_type == "qualification":
            if not payload.target_id:
                raise AppException("target_id is required for qualification verification", status_code=400, code="TARGET_ID_REQUIRED")
            q_oid = to_object_id(payload.target_id)
            qual = await db["academic_qualifications"].find_one({"_id": q_oid, "student_id": sid})
            if not qual:
                raise NotFoundException("Qualification record not found")
            await db["academic_qualifications"].update_one(
                {"_id": q_oid},
                {
                    "$set": {
                        "verification_status": decision,
                        "remarks": payload.remarks,
                        "verified_by": user["_id"],
                        "verified_at": now,
                        "updated_at": now,
                    }
                },
            )
        elif target_type == "document":
            if not payload.target_id:
                raise AppException("target_id is required for document verification", status_code=400, code="TARGET_ID_REQUIRED")
            d_oid = to_object_id(payload.target_id)
            doc = await db["documents"].find_one({"_id": d_oid, "student_id": sid})
            if not doc:
                raise NotFoundException("Document not found")
            await db["documents"].update_one(
                {"_id": d_oid},
                {
                    "$set": {
                        "verification_status": decision,
                        "verification_remarks": payload.remarks,
                        "verified_by": user["_id"],
                        "verified_at": now,
                        "updated_at": now,
                    }
                },
            )
        elif target_type in ("personal", "admission", "tenth", "twelfth", "phd_profile"):
            await db["students"].update_one(
                {"_id": sid},
                {"$set": {f"verification_summary.{target_type}": decision, "updated_at": now}},
            )
            if decision == "correction_required":
                await db["students"].update_one(
                    {"_id": sid},
                    {"$set": {"application_status": ApplicationStatus.CORRECTION_REQUIRED.value, "professor_remarks": payload.remarks}},
                )
        elif target_type == "application":
            prev_status = student["application_status"]
            if decision == "approved":
                next_status = ApplicationStatus.ADMIN_REVIEW_PENDING.value
            elif decision == "correction_required":
                next_status = ApplicationStatus.CORRECTION_REQUIRED.value
            else:
                next_status = ApplicationStatus.REJECTED.value

            await db["students"].update_one(
                {"_id": sid},
                {
                    "$set": {
                        "application_status": next_status,
                        "professor_remarks": payload.remarks,
                        "professor_reviewed_at": now,
                        "professor_reviewed_by": user["_id"],
                        "updated_at": now,
                    }
                },
            )
            await record_approval_history(
                db,
                entity_type="student_application",
                entity_id=str(sid),
                from_status=prev_status,
                to_status=next_status,
                actor_user_id=str(user["_id"]),
                actor_role="professor",
                remarks=payload.remarks,
            )
            if decision == "approved":
                await notify_admins(
                    db,
                    title="Student Application Professor-Approved",
                    message=f"{student['full_name']} ({student['enrollment_number']}) verified by {user['full_name']} and ready for final admin review.",
                    category=NotificationCategory.APPROVAL,
                    related_entity_type="student",
                    related_entity_id=str(sid),
                )

        await db["verification_records"].insert_one(
            {
                "student_id": sid,
                "target_type": target_type,
                "target_id": payload.target_id,
                "reviewer_user_id": user["_id"],
                "reviewer_role": "professor",
                "decision": decision,
                "remarks": payload.remarks,
                "created_at": now,
            }
        )

        # Notify student
        student_user = await db["users"].find_one({"_id": student["user_id"]})
        notif_cat = (
            NotificationCategory.APPROVAL
            if decision == "approved"
            else (NotificationCategory.CORRECTION if decision == "correction_required" else NotificationCategory.REJECTION)
        )
        await create_notification(
            db,
            user_id=student["user_id"],
            title=f"Professor Review: {target_type.replace('_', ' ').title()} {decision.replace('_', ' ').title()}",
            message=payload.remarks or f"Your {target_type} record was marked as {decision}.",
            category=notif_cat,
            related_entity_type="student",
            related_entity_id=str(sid),
        )
        if student_user:
            if decision == "approved":
                await email_service.send_academic_record_approval(
                    student_user["email"], student["full_name"], f"Professor Review ({target_type})", payload.remarks
                )
            elif decision == "correction_required":
                await email_service.send_correction_request(
                    student_user["email"], student["full_name"], target_type, payload.remarks
                )
            else:
                await email_service.send_academic_record_rejection(
                    student_user["email"], student["full_name"], f"Professor Review ({target_type})", payload.remarks
                )

        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="professor",
            action="professor_verification_decision",
            resource_type=target_type,
            resource_id=payload.target_id or str(sid),
            details={"student_id": str(sid), "decision": decision},
        )
        return await self.get_student_detail_for_professor(db, assignments, str(sid))

    async def update_profile(
        self, db: Any, professor: Dict[str, Any], payload: ProfessorProfileUpdateSchema
    ) -> Dict[str, Any]:
        updates: Dict[str, Any] = {"updated_at": utc_now()}
        if payload.mobile_number is not None:
            updates["mobile_number"] = payload.mobile_number
        if payload.designation is not None:
            updates["designation"] = payload.designation
        if payload.profile_photo_doc_id is not None:
            updates["profile_photo_doc_id"] = payload.profile_photo_doc_id
        await db["professors"].update_one({"_id": professor["_id"]}, {"$set": updates})
        return serialize_doc(await db["professors"].find_one({"_id": professor["_id"]}))

    async def get_verification_history(self, db: Any, professor_user_id: Any) -> List[Dict[str, Any]]:
        items = await db["verification_records"].find({"reviewer_user_id": professor_user_id}).sort("created_at", -1).limit(100).to_list(length=100)
        return serialize_list(items)

    async def decide_student_registration(
        self,
        db: Any,
        *,
        user: Dict[str, Any],
        assignments: List[Dict[str, Any]],
        student_id: str,
        decision: str,
        remarks: str = "",
    ) -> Dict[str, Any]:
        sid = to_object_id(student_id)
        if sid is None:
            raise NotFoundException("Student record not found")
        student = await db["students"].find_one({"_id": sid})
        if not student:
            raise NotFoundException("Student record not found")
        if not student_matches_assignments(student, assignments):
            raise ForbiddenException(
                "Access denied: student is outside your authorized department/section assignments.",
                code="OUTSIDE_ASSIGNMENT_SCOPE",
            )
        if decision not in ("approved", "rejected"):
            raise AppException("Decision must be 'approved' or 'rejected'", status_code=400, code="INVALID_DECISION")

        now = utc_now()
        prev = student.get("approval_status") or AccountApprovalStatus.PENDING_ADMIN_APPROVAL.value
        new_approval = AccountApprovalStatus.APPROVED.value if decision == "approved" else AccountApprovalStatus.REJECTED.value
        new_user_status = "active" if decision == "approved" else "rejected"
        new_app_status = student.get("application_status")
        if decision == "approved" and new_app_status in (None, ApplicationStatus.EMAIL_VERIFICATION_PENDING.value):
            new_app_status = ApplicationStatus.PROFILE_INCOMPLETE.value
        elif decision == "rejected":
            new_app_status = ApplicationStatus.REJECTED.value

        await db["students"].update_one(
            {"_id": sid},
            {
                "$set": {
                    "approval_status": new_approval,
                    "application_status": new_app_status,
                    "professor_remarks": remarks,
                    "professor_reviewed_at": now,
                    "professor_reviewed_by": user["_id"],
                    "updated_at": now,
                }
            },
        )
        await db["users"].update_one({"_id": student["user_id"]}, {"$set": {"status": new_user_status, "updated_at": now}})
        await record_approval_history(
            db,
            entity_type="student_registration",
            entity_id=str(sid),
            from_status=prev,
            to_status=new_approval,
            actor_user_id=str(user["_id"]),
            actor_role="professor",
            remarks=remarks,
        )
        student_user = await db["users"].find_one({"_id": student["user_id"]})
        if student_user:
            if decision == "approved":
                await email_service.send_academic_record_approval(
                    student_user["email"], student["full_name"], "Student Registration Approved", remarks
                )
            else:
                await email_service.send_academic_record_rejection(
                    student_user["email"], student["full_name"], "Student Registration", remarks or "Registration rejected"
                )
        await create_notification(
            db,
            user_id=student["user_id"],
            title=f"Student Registration {decision.title()}",
            message=remarks or f"Your registration was {decision} by faculty.",
            category=NotificationCategory.APPROVAL if decision == "approved" else NotificationCategory.REJECTION,
            related_entity_type="student",
            related_entity_id=str(sid),
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="professor",
            action=f"professor_student_registration_{decision}",
            resource_type="student",
            resource_id=str(sid),
            details={"remarks": remarks},
        )
        return serialize_doc(await db["students"].find_one({"_id": sid}))


professor_service = ProfessorService()
