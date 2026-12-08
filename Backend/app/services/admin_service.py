from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ConflictException, NotFoundException
from app.core.security import hash_password, utc_now
from app.models.enums import (
    AccountApprovalStatus,
    ApplicationStatus,
    NotificationCategory,
    ProfessorApprovalStatus,
    UserAccountStatus,
    UserRole,
)
from app.schemas.admin import (
    AcademicSessionUpsertSchema,
    AccountStatusUpdateSchema,
    AdminStudentDecisionSchema,
    CreateAdminSchema,
    DepartmentUpsertSchema,
    ProfessorApprovalDecisionSchema,
    ProfessorAssignmentCreateSchema,
    ProgrammeUpsertSchema,
    SectionUpsertSchema,
    SystemSettingUpdateSchema,
)
from app.services.audit_service import log_audit_event, record_approval_history
from app.services.email_service import email_service
from app.services.notification_service import create_notification
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class AdminService:
    async def get_dashboard_overview(self, db: Any) -> Dict[str, Any]:
        total_students = await db["students"].count_documents({})
        approved_students = await db["students"].count_documents(
            {"$or": [{"approval_status": AccountApprovalStatus.APPROVED.value}, {"application_status": ApplicationStatus.APPROVED.value}]}
        )
        pending_student_registrations = await db["students"].count_documents(
            {"approval_status": AccountApprovalStatus.PENDING_ADMIN_APPROVAL.value}
        )
        pending_registrations = await db["students"].count_documents(
            {
                "$or": [
                    {"approval_status": AccountApprovalStatus.PENDING_ADMIN_APPROVAL.value},
                    {
                        "application_status": {
                            "$in": [
                                ApplicationStatus.SUBMITTED.value,
                                ApplicationStatus.PROFESSOR_REVIEW_PENDING.value,
                                ApplicationStatus.PROFESSOR_APPROVED.value,
                                ApplicationStatus.ADMIN_REVIEW_PENDING.value,
                            ]
                        }
                    },
                ]
            }
        )
        rejected_registrations = await db["students"].count_documents({"application_status": ApplicationStatus.REJECTED.value})
        total_professors = await db["professors"].count_documents({})
        pending_professors = await db["professors"].count_documents({"approval_status": ProfessorApprovalStatus.PENDING.value})
        total_departments = await db["departments"].count_documents({"is_active": True})
        total_academic_records = await db["semester_results"].count_documents({})
        total_uploaded_documents = await db["documents"].count_documents({"is_active": True})

        all_students = await db["students"].find(
            {},
            {"department_code": 1, "programme_code": 1, "current_academic_year": 1, "application_status": 1},
        ).to_list(length=5000)

        dept_stats: Dict[str, int] = {}
        prog_stats: Dict[str, int] = {}
        year_stats: Dict[str, int] = {}
        for s in all_students:
            d = s.get("department_code", "UNKNOWN")
            p = s.get("programme_code", "UNKNOWN")
            y = str(s.get("current_academic_year", 1))
            dept_stats[d] = dept_stats.get(d, 0) + 1
            prog_stats[p] = prog_stats.get(p, 0) + 1
            year_stats[y] = year_stats.get(y, 0) + 1

        recent_activities = await db["audit_logs"].find({}).sort("created_at", -1).limit(20).to_list(length=20)

        return {
            "counts": {
                "total_students": total_students,
                "approved_students": approved_students,
                "pending_student_registrations": pending_student_registrations,
                "pending_registrations": pending_registrations,
                "rejected_registrations": rejected_registrations,
                "total_professors": total_professors,
                "total_faculty": total_professors,
                "pending_professor_approvals": pending_professors,
                "total_departments": total_departments,
                "total_academic_records": total_academic_records,
                "total_uploaded_documents": total_uploaded_documents,
            },
            "department_statistics": [{"department_code": k, "count": v} for k, v in sorted(dept_stats.items())],
            "programme_statistics": [{"programme_code": k, "count": v} for k, v in sorted(prog_stats.items())],
            "academic_year_statistics": [{"academic_year": k, "count": v} for k, v in sorted(year_stats.items())],
            "recent_activities": serialize_list(recent_activities),
        }

    async def list_professors(
        self,
        db: Any,
        *,
        approval_status: Optional[str] = None,
        department_code: Optional[str] = None,
        search: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if approval_status:
            query["approval_status"] = approval_status
        if department_code:
            query["department_code"] = department_code.strip().upper()
        if search:
            q = search.strip()
            query["$or"] = [
                {"full_name": {"$regex": q, "$options": "i"}},
                {"employee_id": {"$regex": q, "$options": "i"}},
                {"official_email": {"$regex": q, "$options": "i"}},
            ]
        profs = await db["professors"].find(query).sort("created_at", -1).to_list(length=200)
        result: List[Dict[str, Any]] = []
        for p in profs:
            assignments = await db["professor_assignments"].find({"professor_id": p["_id"], "is_active": True}).to_list(length=50)
            item = serialize_doc(p)
            item["assignments"] = serialize_list(assignments)
            result.append(item)
        return result

    async def decide_professor_approval(
        self, db: Any, admin_user: Dict[str, Any], professor_id: str, payload: ProfessorApprovalDecisionSchema
    ) -> Dict[str, Any]:
        pid = to_object_id(professor_id)
        if pid is None:
            raise NotFoundException("Professor not found")
        prof = await db["professors"].find_one({"_id": pid})
        if not prof:
            raise NotFoundException("Professor not found")

        now = utc_now()
        prev = prof["approval_status"]
        new_status = payload.decision

        await db["professors"].update_one(
            {"_id": pid},
            {
                "$set": {
                    "approval_status": new_status,
                    "rejection_reason": payload.remarks if new_status in ("rejected", "suspended") else None,
                    "approved_by": admin_user["_id"] if new_status == "approved" else prof.get("approved_by"),
                    "approved_at": now if new_status == "approved" else prof.get("approved_at"),
                    "updated_at": now,
                }
            },
        )

        user_status = (
            UserAccountStatus.ACTIVE.value
            if new_status == "approved"
            else (UserAccountStatus.REJECTED.value if new_status == "rejected" else UserAccountStatus.SUSPENDED.value)
        )
        await db["users"].update_one({"_id": prof["user_id"]}, {"$set": {"status": user_status, "updated_at": now}})

        await record_approval_history(
            db,
            entity_type="professor_registration",
            entity_id=str(pid),
            from_status=prev,
            to_status=new_status,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            remarks=payload.remarks,
        )

        if new_status == "approved":
            await create_notification(
                db,
                user_id=prof["user_id"],
                title="Faculty Account Approved",
                message="Your faculty account has been approved by the MCAET Administrator.",
                category=NotificationCategory.APPROVAL,
            )
            await email_service.send_professor_approval(prof["official_email"], prof["full_name"])
        elif new_status == "rejected":
            await email_service.send_professor_rejection(prof["official_email"], prof["full_name"], payload.remarks or "Not approved")

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action=f"professor_{new_status}",
            resource_type="professor",
            resource_id=str(pid),
            details={"remarks": payload.remarks},
        )
        return serialize_doc(await db["professors"].find_one({"_id": pid}))

    async def assign_professor(
        self, db: Any, admin_user: Dict[str, Any], payload: ProfessorAssignmentCreateSchema
    ) -> Dict[str, Any]:
        pid = to_object_id(payload.professor_id)
        if pid is None:
            raise NotFoundException("Professor not found")
        prof = await db["professors"].find_one({"_id": pid})
        if not prof:
            raise NotFoundException("Professor not found")
        if prof.get("approval_status") != ProfessorApprovalStatus.APPROVED.value:
            raise AppException("Approve the professor before assigning departments or sections", status_code=400, code="PROFESSOR_NOT_APPROVED")

        dept = await db["departments"].find_one({"code": payload.department_code})
        if not dept:
            raise AppException("Invalid department code", status_code=400, code="INVALID_DEPARTMENT")

        if payload.programme_code:
            prog = await db["programmes"].find_one({"code": payload.programme_code})
            if not prog:
                raise AppException("Invalid programme code", status_code=400, code="INVALID_PROGRAMME")

        existing = await db["professor_assignments"].find_one(
            {
                "professor_user_id": prof["user_id"],
                "department_code": payload.department_code,
                "programme_code": payload.programme_code,
                "academic_year": payload.academic_year,
                "section_name": payload.section_name,
            }
        )
        now = utc_now()
        if existing:
            await db["professor_assignments"].update_one(
                {"_id": existing["_id"]},
                {
                    "$set": {
                        "is_active": True,
                        "designation": payload.designation or prof.get("designation"),
                        "responsibilities": payload.responsibilities or "",
                        "assigned_by": admin_user["_id"],
                        "updated_at": now,
                    }
                },
            )
            asgn_id = existing["_id"]
        else:
            res = await db["professor_assignments"].insert_one(
                {
                    "professor_id": prof["_id"],
                    "professor_user_id": prof["user_id"],
                    "department_code": payload.department_code,
                    "programme_code": payload.programme_code,
                    "academic_year": payload.academic_year,
                    "section_name": payload.section_name,
                    "designation": payload.designation or prof.get("designation"),
                    "responsibilities": payload.responsibilities or "",
                    "is_active": True,
                    "assigned_by": admin_user["_id"],
                    "created_at": now,
                    "updated_at": now,
                }
            )
            asgn_id = res.inserted_id

        await create_notification(
            db,
            user_id=prof["user_id"],
            title="New Verification Assignment",
            message=f"Assigned to {payload.department_code} {payload.programme_code or 'All Programmes'} Year {payload.academic_year or 'All'} Section {payload.section_name or 'All'}.",
            category=NotificationCategory.ASSIGNMENT,
            related_entity_type="professor_assignment",
            related_entity_id=str(asgn_id),
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="professor_assigned",
            resource_type="professor_assignment",
            resource_id=str(asgn_id),
            details=payload.model_dump(),
        )
        return serialize_doc(await db["professor_assignments"].find_one({"_id": asgn_id}))

    async def remove_professor_assignment(self, db: Any, admin_user: Dict[str, Any], assignment_id: str) -> None:
        aid = to_object_id(assignment_id)
        if aid is None:
            raise NotFoundException("Assignment not found")
        asgn = await db["professor_assignments"].find_one({"_id": aid})
        if not asgn:
            raise NotFoundException("Assignment not found")
        await db["professor_assignments"].delete_one({"_id": aid})
        await create_notification(
            db,
            user_id=asgn["professor_user_id"],
            title="Assignment Removed",
            message=f"Your assignment for {asgn['department_code']} ({asgn.get('programme_code') or 'All'}) was removed by administration.",
            category=NotificationCategory.ASSIGNMENT,
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="professor_assignment_removed",
            resource_type="professor_assignment",
            resource_id=assignment_id,
        )

    async def list_students(
        self,
        db: Any,
        *,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        academic_year: Optional[int] = None,
        semester: Optional[int] = None,
        section_name: Optional[str] = None,
        application_status: Optional[str] = None,
        approval_status: Optional[str] = None,
        admission_year: Optional[int] = None,
        academic_session: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> Dict[str, Any]:
        query: Dict[str, Any] = {}
        if department_code:
            query["department_code"] = department_code.strip().upper()
        if programme_code:
            query["programme_code"] = programme_code.strip().upper()
        if academic_year:
            query["current_academic_year"] = academic_year
        if semester is not None:
            query["current_semester"] = semester
        if section_name:
            query["section_name"] = section_name.strip().upper()
        if application_status:
            query["application_status"] = application_status
        if approval_status:
            query["approval_status"] = approval_status
        if admission_year:
            query["admission_year"] = admission_year
        if academic_session:
            query["academic_session"] = academic_session.strip()
        if search:
            q = search.strip()
            query["$or"] = [
                {"full_name": {"$regex": q, "$options": "i"}},
                {"enrollment_number": {"$regex": q, "$options": "i"}},
                {"email": {"$regex": q, "$options": "i"}},
            ]

        total = await db["students"].count_documents(query)
        skip = (page - 1) * page_size
        students = await db["students"].find(query).sort("updated_at", -1).skip(skip).limit(page_size).to_list(length=page_size)
        return {"items": serialize_list(students), "total": total, "page": page, "page_size": page_size}

    async def get_student_full_admin(self, db: Any, student_id: str) -> Dict[str, Any]:
        sid = to_object_id(student_id)
        if sid is None:
            raise NotFoundException("Student not found")
        student = await db["students"].find_one({"_id": sid})
        if not student:
            raise NotFoundException("Student not found")

        qualifications = await db["academic_qualifications"].find({"student_id": sid}).to_list(length=20)
        semesters = await db["semester_results"].find({"student_id": sid}).sort("semester_number", 1).to_list(length=20)
        for sem in semesters:
            subjects = await db["semester_subjects"].find({"semester_result_id": sem["_id"]}).to_list(length=50)
            sem["subjects"] = serialize_list(subjects)
        documents = await db["documents"].find({"student_id": sid, "is_active": True}).sort("created_at", -1).to_list(length=50)
        history = await db["approval_history"].find({"entity_id": str(sid)}).sort("created_at", -1).to_list(length=50)
        verifications = await db["verification_records"].find({"student_id": sid}).sort("created_at", -1).to_list(length=50)

        return {
            "student": serialize_doc(student),
            "previous_qualifications": serialize_list(qualifications),
            "semester_results": serialize_list(semesters),
            "documents": serialize_list(documents),
            "approval_history": serialize_list(history),
            "verification_records": serialize_list(verifications),
        }

    async def decide_student_final_approval(
        self, db: Any, admin_user: Dict[str, Any], student_id: str, payload: AdminStudentDecisionSchema
    ) -> Dict[str, Any]:
        sid = to_object_id(student_id)
        if sid is None:
            raise NotFoundException("Student not found")
        student = await db["students"].find_one({"_id": sid})
        if not student:
            raise NotFoundException("Student not found")

        prev_status = student["application_status"]
        decision = payload.decision

        if decision == "approved" and prev_status not in (
            ApplicationStatus.PROFESSOR_APPROVED.value,
            ApplicationStatus.ADMIN_REVIEW_PENDING.value,
        ):
            raise AppException(
                "Final administrative approval requires prior professor verification approval.",
                status_code=400,
                code="PROFESSOR_APPROVAL_REQUIRED",
            )

        now = utc_now()
        await db["students"].update_one(
            {"_id": sid},
            {
                "$set": {
                    "application_status": decision,
                    "admin_remarks": payload.remarks,
                    "admin_reviewed_at": now,
                    "admin_reviewed_by": admin_user["_id"],
                    "updated_at": now,
                }
            },
        )
        if decision == "suspended":
            await db["users"].update_one({"_id": student["user_id"]}, {"$set": {"status": "suspended"}, "$inc": {"token_version": 1}})

        await record_approval_history(
            db,
            entity_type="student_application",
            entity_id=str(sid),
            from_status=prev_status,
            to_status=decision,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            remarks=payload.remarks,
        )

        student_user = await db["users"].find_one({"_id": student["user_id"]})
        await create_notification(
            db,
            user_id=student["user_id"],
            title=f"Final Administrative Status: {decision.replace('_', ' ').title()}",
            message=payload.remarks or f"Your application status is now {decision}.",
            category=NotificationCategory.APPROVAL if decision == "approved" else NotificationCategory.REJECTION,
            related_entity_type="student",
            related_entity_id=str(sid),
        )
        if student_user:
            if decision == "approved":
                await email_service.send_academic_record_approval(
                    student_user["email"], student["full_name"], "Final Administrative Approval", payload.remarks
                )
            elif decision == "correction_required":
                await email_service.send_correction_request(
                    student_user["email"], student["full_name"], "Full Application", payload.remarks
                )
            elif decision == "rejected":
                await email_service.send_academic_record_rejection(
                    student_user["email"], student["full_name"], "Final Administrative Review", payload.remarks
                )

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action=f"admin_student_{decision}",
            resource_type="student",
            resource_id=str(sid),
            details={"remarks": payload.remarks},
        )
        return serialize_doc(await db["students"].find_one({"_id": sid}))

    async def update_account_status(
        self, db: Any, admin_user: Dict[str, Any], user_id: str, payload: AccountStatusUpdateSchema
    ) -> Dict[str, Any]:
        uid = to_object_id(user_id)
        if uid is None:
            raise NotFoundException("User not found")
        target = await db["users"].find_one({"_id": uid})
        if not target:
            raise NotFoundException("User not found")
        if target["_id"] == admin_user["_id"]:
            raise AppException("Administrators cannot suspend their own active account", status_code=400, code="SELF_ACTION_BLOCKED")

        now = utc_now()
        update_doc: Dict[str, Any] = {"$set": {"status": payload.status, "updated_at": now}}
        if payload.status == "suspended":
            update_doc["$inc"] = {"token_version": 1}
        await db["users"].update_one({"_id": uid}, update_doc)

        if target["role"] == "student":
            next_app_status = ApplicationStatus.SUSPENDED.value if payload.status == "suspended" else ApplicationStatus.PROFILE_INCOMPLETE.value
            await db["students"].update_one({"user_id": uid}, {"$set": {"application_status": next_app_status, "updated_at": now}})
        elif target["role"] == "professor":
            next_p_status = ProfessorApprovalStatus.SUSPENDED.value if payload.status == "suspended" else ProfessorApprovalStatus.APPROVED.value
            await db["professors"].update_one({"user_id": uid}, {"$set": {"approval_status": next_p_status, "updated_at": now}})

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action=f"account_{payload.status}",
            resource_type="user",
            resource_id=user_id,
            details={"reason": payload.reason},
        )
        return {"user_id": user_id, "status": payload.status}

    async def upsert_department(self, db: Any, admin_user: Dict[str, Any], payload: DepartmentUpsertSchema) -> Dict[str, Any]:
        now = utc_now()
        await db["departments"].update_one(
            {"code": payload.code},
            {"$set": {**payload.model_dump(), "updated_at": now}, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        await log_audit_event(db, actor_user_id=str(admin_user["_id"]), actor_role="admin", action="department_upserted", resource_type="department", resource_id=payload.code)
        return serialize_doc(await db["departments"].find_one({"code": payload.code}))

    async def upsert_programme(self, db: Any, admin_user: Dict[str, Any], payload: ProgrammeUpsertSchema) -> Dict[str, Any]:
        now = utc_now()
        await db["programmes"].update_one(
            {"code": payload.code},
            {"$set": {**payload.model_dump(), "updated_at": now}, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        await log_audit_event(db, actor_user_id=str(admin_user["_id"]), actor_role="admin", action="programme_upserted", resource_type="programme", resource_id=payload.code)
        return serialize_doc(await db["programmes"].find_one({"code": payload.code}))

    async def upsert_session(self, db: Any, admin_user: Dict[str, Any], payload: AcademicSessionUpsertSchema) -> Dict[str, Any]:
        now = utc_now()
        if payload.is_current:
            await db["academic_sessions"].update_many({}, {"$set": {"is_current": False}})
        await db["academic_sessions"].update_one(
            {"name": payload.name},
            {"$set": {**payload.model_dump(), "updated_at": now}, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        await log_audit_event(db, actor_user_id=str(admin_user["_id"]), actor_role="admin", action="session_upserted", resource_type="academic_session", resource_id=payload.name)
        return serialize_doc(await db["academic_sessions"].find_one({"name": payload.name}))

    async def upsert_section(self, db: Any, admin_user: Dict[str, Any], payload: SectionUpsertSchema) -> Dict[str, Any]:
        now = utc_now()
        filt = {
            "name": payload.name,
            "department_code": payload.department_code,
            "programme_code": payload.programme_code,
            "academic_year": payload.academic_year,
        }
        await db["sections"].update_one(
            filt,
            {"$set": {**payload.model_dump(), "updated_at": now}, "$setOnInsert": {"created_at": now}},
            upsert=True,
        )
        await log_audit_event(db, actor_user_id=str(admin_user["_id"]), actor_role="admin", action="section_upserted", resource_type="section", details=filt)
        return serialize_doc(await db["sections"].find_one(filt))

    async def list_audit_logs(self, db: Any, *, action: Optional[str] = None, page: int = 1, page_size: int = 40) -> Dict[str, Any]:
        query: Dict[str, Any] = {}
        if action:
            query["action"] = action
        total = await db["audit_logs"].count_documents(query)
        skip = (page - 1) * page_size
        items = await db["audit_logs"].find(query).sort("created_at", -1).skip(skip).limit(page_size).to_list(length=page_size)
        return {"items": serialize_list(items), "total": total, "page": page, "page_size": page_size}

    async def list_correction_requests(self, db: Any, status_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if status_filter:
            query["status"] = status_filter
        items = await db["correction_requests"].find(query).sort("created_at", -1).to_list(length=100)
        return serialize_list(items)

    async def resolve_correction_request(
        self, db: Any, admin_user: Dict[str, Any], request_id: str, decision: str, remarks: str
    ) -> Dict[str, Any]:
        rid = to_object_id(request_id)
        if rid is None:
            raise NotFoundException("Correction request not found")
        req = await db["correction_requests"].find_one({"_id": rid})
        if not req:
            raise NotFoundException("Correction request not found")

        now = utc_now()
        await db["correction_requests"].update_one(
            {"_id": rid},
            {"$set": {"status": decision, "reviewed_by": admin_user["_id"], "review_remarks": remarks, "updated_at": now}},
        )
        if decision == "approved":
            if req.get("target_type") == "semester" and req.get("target_id"):
                sem_oid = to_object_id(req["target_id"])
                if sem_oid:
                    await db["semester_results"].update_one(
                        {"_id": sem_oid},
                        {"$set": {"is_locked": False, "verification_status": "correction_required", "updated_at": now}},
                    )
            else:
                await db["students"].update_one(
                    {"_id": req["student_id"]},
                    {"$set": {"application_status": ApplicationStatus.CORRECTION_REQUIRED.value, "updated_at": now}},
                )

        await create_notification(
            db,
            user_id=req["user_id"],
            title=f"Correction Request {decision.title()}",
            message=remarks or f"Your correction request for {req['target_type']} was {decision}.",
            category=NotificationCategory.CORRECTION,
            related_entity_type="correction_request",
            related_entity_id=request_id,
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action=f"correction_request_{decision}",
            resource_type="correction_request",
            resource_id=request_id,
        )
        return serialize_doc(await db["correction_requests"].find_one({"_id": rid}))

    async def get_system_settings(self, db: Any) -> Dict[str, Any]:
        docs = await db["system_settings"].find({}).to_list(length=50)
        return {d["key"]: d["value"] for d in docs}

    async def update_system_setting(
        self, db: Any, admin_user: Dict[str, Any], key: str, payload: SystemSettingUpdateSchema
    ) -> Dict[str, Any]:
        now = utc_now()
        await db["system_settings"].update_one(
            {"key": key},
            {"$set": {"key": key, "value": payload.value, "updated_by": str(admin_user["_id"]), "updated_at": now}},
            upsert=True,
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="system_setting_updated",
            resource_type="system_setting",
            resource_id=key,
        )
        return {"key": key, "value": payload.value}

    async def create_admin_account(
        self, db: Any, admin_user: Dict[str, Any], payload: CreateAdminSchema
    ) -> Dict[str, Any]:
        if await db["users"].find_one({"email": payload.email}):
            raise ConflictException("An account with this email already exists", code="DUPLICATE_EMAIL")
        now = utc_now()
        res = await db["users"].insert_one(
            {
                "email": payload.email,
                "full_name": payload.full_name.strip(),
                "password_hash": hash_password(payload.password),
                "role": UserRole.ADMIN.value,
                "status": UserAccountStatus.ACTIVE.value,
                "email_verified": True,
                "token_version": 0,
                "last_login_at": None,
                "created_at": now,
                "updated_at": now,
            }
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="admin_account_created",
            resource_type="user",
            resource_id=str(res.inserted_id),
            details={"email": payload.email},
        )
        return serialize_doc(await db["users"].find_one({"_id": res.inserted_id}, {"password_hash": 0}))

    async def decide_student_registration(
        self, db: Any, admin_user: Dict[str, Any], student_id: str, decision: str, remarks: str = ""
    ) -> Dict[str, Any]:
        sid = to_object_id(student_id)
        if sid is None:
            raise NotFoundException("Student not found")
        student = await db["students"].find_one({"_id": sid})
        if not student:
            raise NotFoundException("Student not found")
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
                    "admin_remarks": remarks,
                    "admin_reviewed_at": now,
                    "admin_reviewed_by": admin_user["_id"],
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
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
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
            message=remarks or f"Your student account registration was {decision} by administration.",
            category=NotificationCategory.APPROVAL if decision == "approved" else NotificationCategory.REJECTION,
            related_entity_type="student",
            related_entity_id=str(sid),
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action=f"admin_student_registration_{decision}",
            resource_type="student",
            resource_id=str(sid),
            details={"remarks": remarks},
        )
        return serialize_doc(await db["students"].find_one({"_id": sid}))

    async def list_all_documents(
        self,
        db: Any,
        *,
        document_type: Optional[str] = None,
        verification_status: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 40,
    ) -> Dict[str, Any]:
        query: Dict[str, Any] = {"is_active": True}
        if document_type:
            query["document_type"] = document_type
        if verification_status:
            query["verification_status"] = verification_status
        if search:
            q = search.strip()
            query["$or"] = [
                {"document_title": {"$regex": q, "$options": "i"}},
                {"document_category": {"$regex": q, "$options": "i"}},
                {"original_filename": {"$regex": q, "$options": "i"}},
            ]
        total = await db["documents"].count_documents(query)
        skip = (page - 1) * page_size
        docs = await db["documents"].find(query).sort("created_at", -1).skip(skip).limit(page_size).to_list(length=page_size)
        enriched = []
        for d in docs:
            item = serialize_doc(d)
            if d.get("student_id"):
                st = await db["students"].find_one({"_id": d["student_id"]}, {"full_name": 1, "enrollment_number": 1, "department_code": 1})
                if st:
                    item["student_name"] = st.get("full_name")
                    item["enrollment_number"] = st.get("enrollment_number")
                    item["department_code"] = st.get("department_code")
            enriched.append(item)
        return {"items": enriched, "total": total, "page": page, "page_size": page_size}

    async def verify_document(
        self, db: Any, admin_user: Dict[str, Any], doc_id: str, decision: str, remarks: str = ""
    ) -> Dict[str, Any]:
        oid = to_object_id(doc_id)
        if oid is None:
            raise NotFoundException("Document not found")
        doc = await db["documents"].find_one({"_id": oid})
        if not doc:
            raise NotFoundException("Document not found")

        now = utc_now()
        await db["documents"].update_one(
            {"_id": oid},
            {
                "$set": {
                    "verification_status": decision,
                    "verification_remarks": remarks,
                    "verified_by": admin_user["_id"],
                    "verified_at": now,
                    "updated_at": now,
                }
            },
        )
        await create_notification(
            db,
            user_id=doc["owner_user_id"],
            title=f"Document {decision.replace('_', ' ').title()}",
            message=remarks or f"Document '{doc.get('document_title') or doc.get('document_type')}' was marked as {decision}.",
            category=NotificationCategory.APPROVAL if decision == "approved" else NotificationCategory.CORRECTION,
            related_entity_type="document",
            related_entity_id=doc_id,
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="admin_document_verified",
            resource_type="document",
            resource_id=doc_id,
            details={"decision": decision, "remarks": remarks},
        )
        return serialize_doc(await db["documents"].find_one({"_id": oid}))


admin_service = AdminService()
