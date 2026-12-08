from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ConflictException, NotFoundException
from app.core.security import utc_now
from app.models.enums import ApplicationStatus, NotificationCategory, UserRole
from app.schemas.curriculum_scholarships import (
    ScholarshipAppReviewSchema,
    ScholarshipApplySchema,
    ScholarshipCreateSchema,
    ScholarshipUpdateSchema,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import dispatch_notification, notify_admins
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class ScholarshipService:
    async def create_scholarship(self, db: Any, admin_user: Dict[str, Any], payload: ScholarshipCreateSchema) -> Dict[str, Any]:
        now = utc_now()
        doc = {
            "title": payload.title.strip(),
            "provider": payload.provider.strip(),
            "description": payload.description.strip(),
            "eligibility_criteria": payload.eligibility_criteria.strip(),
            "required_documents": [d.strip() for d in payload.required_documents if d.strip()],
            "opening_date": payload.opening_date,
            "closing_date": payload.closing_date,
            "min_cgpa": float(payload.min_cgpa),
            "status": payload.status,
            "created_by_user_id": admin_user["_id"],
            "created_at": now,
            "updated_at": now,
        }
        res = await db["scholarships"].insert_one(doc)
        doc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="scholarship_created",
            resource_type="scholarship",
            resource_id=str(doc["_id"]),
            details={"title": doc["title"], "status": doc["status"]},
        )
        return serialize_doc(doc) or {}

    async def update_scholarship(
        self, db: Any, admin_user: Dict[str, Any], scholarship_id: str, payload: ScholarshipUpdateSchema
    ) -> Dict[str, Any]:
        oid = to_object_id(scholarship_id)
        existing = await db["scholarships"].find_one({"_id": oid}) if oid else None
        if not existing:
            raise NotFoundException("Scholarship not found")
        updates: Dict[str, Any] = {"updated_at": utc_now()}
        for k, v in payload.model_dump(exclude_none=True).items():
            updates[k] = v
        await db["scholarships"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["scholarships"].find_one({"_id": oid})
        return serialize_doc(updated) or {}

    async def _evaluate_student_advisory(self, db: Any, student: Dict[str, Any], sch: Dict[str, Any]) -> Dict[str, Any]:
        """Advisory eligibility note ONLY; never auto-declares incomplete profile eligible."""
        reasons: List[str] = []
        profile_complete = bool(
            student.get("application_status") == ApplicationStatus.APPROVED.value
            and student.get("personal_info")
            and student.get("tenth_info")
        )
        if not profile_complete:
            reasons.append("Profile incomplete or pending full verification — final eligibility requires authorized manual verification.")

        sems = await db["semester_results"].find({"student_id": student["_id"]}).sort("semester_number", -1).to_list(length=5)
        cgpa = float(sems[0].get("cgpa") or 0) if sems else None
        min_cgpa = float(sch.get("min_cgpa") or 0.0)
        if min_cgpa > 0:
            if cgpa is None:
                reasons.append(f"Minimum CGPA {min_cgpa} required (no verified semester record yet).")
            elif cgpa < min_cgpa:
                reasons.append(f"Current CGPA {cgpa} is below threshold {min_cgpa}.")

        return {
            "profile_verified_complete": profile_complete,
            "current_cgpa": cgpa,
            "advisory_notes": reasons,
            "requires_manual_verification": True,
        }

    async def list_scholarships(self, db: Any, current_user: Dict[str, Any]) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {} if current_user["role"] == UserRole.ADMIN.value else {"status": "Published"}
        rows = await db["scholarships"].find(query).sort("created_at", -1).to_list(length=200)
        if current_user["role"] != UserRole.STUDENT.value:
            return serialize_list(rows)

        student = await db["students"].find_one({"user_id": current_user["_id"]})
        if not student:
            return []
        apps = await db["scholarship_applications"].find({"student_id": student["_id"]}).to_list(length=100)
        app_map = {str(a["scholarship_id"]): a for a in apps}

        enriched: List[Dict[str, Any]] = []
        for sch in rows:
            item = serialize_doc(sch) or {}
            item["eligibility_advisory"] = await self._evaluate_student_advisory(db, student, sch)
            item["my_application"] = serialize_doc(app_map.get(str(sch["_id"])))
            enriched.append(item)
        return enriched

    async def apply_scholarship(
        self, db: Any, user: Dict[str, Any], student: Dict[str, Any], scholarship_id: str, payload: ScholarshipApplySchema
    ) -> Dict[str, Any]:
        oid = to_object_id(scholarship_id)
        sch = await db["scholarships"].find_one({"_id": oid}) if oid else None
        if not sch or sch.get("status") != "Published":
            raise NotFoundException("Published scholarship opportunity not found")

        today_str = utc_now().strftime("%Y-%m-%d")
        if today_str < sch["opening_date"] or today_str > sch["closing_date"]:
            raise AppException(
                f"Applications open between {sch['opening_date']} and {sch['closing_date']}.",
                status_code=400,
                code="SCHOLARSHIP_WINDOW_CLOSED",
            )

        if await db["scholarship_applications"].find_one({"scholarship_id": oid, "student_id": student["_id"]}):
            raise ConflictException("You have already applied for this scholarship.", code="DUPLICATE_SCHOLARSHIP_APP")

        valid_docs: List[str] = []
        for did in payload.supporting_doc_ids:
            d_oid = to_object_id(did)
            doc = await db["documents"].find_one({"_id": d_oid, "owner_user_id": user["_id"], "is_active": True}) if d_oid else None
            if not doc:
                raise AppException(f"Invalid supporting document ID: {did}", status_code=400, code="INVALID_SUPPORTING_DOC")
            valid_docs.append(str(doc["_id"]))

        advisory = await self._evaluate_student_advisory(db, student, sch)
        now = utc_now()
        app_doc = {
            "scholarship_id": oid,
            "scholarship_title": sch["title"],
            "student_id": student["_id"],
            "user_id": user["_id"],
            "student_name": student.get("full_name", ""),
            "enrollment_number": student.get("enrollment_number", ""),
            "department_code": student.get("department_code", ""),
            "supporting_doc_ids": valid_docs,
            "statement": payload.statement.strip(),
            "declared_family_income": payload.declared_family_income,
            "eligibility_advisory": advisory,
            "status": "Application Submitted",
            "rejection_reason": None,
            "remarks": None,
            "created_at": now,
            "updated_at": now,
        }
        res = await db["scholarship_applications"].insert_one(app_doc)
        app_doc["_id"] = res.inserted_id

        await notify_admins(
            db,
            title=f"Scholarship Application: {sch['title']}",
            message=f"{student['full_name']} ({student['enrollment_number']}) applied for verification.",
            category=NotificationCategory.SCHOLARSHIP,
            related_entity_type="scholarship_application",
            related_entity_id=str(app_doc["_id"]),
            event_key_prefix=f"sch_app_{app_doc['_id']}",
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="student",
            action="scholarship_applied",
            resource_type="scholarship_application",
            resource_id=str(app_doc["_id"]),
            details={"scholarship_id": scholarship_id},
        )
        return serialize_doc(app_doc) or {}

    async def list_applications(self, db: Any, *, scholarship_id: Optional[str] = None, status_filter: Optional[str] = None) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if scholarship_id:
            oid = to_object_id(scholarship_id)
            if oid:
                query["scholarship_id"] = oid
        if status_filter:
            query["status"] = status_filter
        rows = await db["scholarship_applications"].find(query).sort("created_at", -1).to_list(length=500)
        return serialize_list(rows)

    async def review_application(
        self, db: Any, admin_user: Dict[str, Any], app_id: str, payload: ScholarshipAppReviewSchema
    ) -> Dict[str, Any]:
        oid = to_object_id(app_id)
        app_doc = await db["scholarship_applications"].find_one({"_id": oid}) if oid else None
        if not app_doc:
            raise NotFoundException("Scholarship application not found")

        now = utc_now()
        updates: Dict[str, Any] = {
            "status": payload.decision,
            "remarks": payload.remarks.strip(),
            "verified_by_user_id": admin_user["_id"],
            "verified_at": now,
            "updated_at": now,
        }
        if payload.decision == "Rejected":
            if not payload.remarks.strip():
                raise AppException("Rejection reason is required", status_code=400, code="REJECTION_REASON_REQUIRED")
            updates["rejection_reason"] = payload.remarks.strip()

        await db["scholarship_applications"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["scholarship_applications"].find_one({"_id": oid})

        await dispatch_notification(
            db,
            user_id=app_doc["user_id"],
            title=f"Scholarship {payload.decision}: {app_doc.get('scholarship_title')}",
            message=payload.remarks.strip() or f"Your scholarship application status is now {payload.decision}.",
            category=NotificationCategory.SCHOLARSHIP,
            related_entity_type="scholarship_application",
            related_entity_id=app_id,
            event_key=f"sch_rev_{app_id}_{payload.decision}",
            send_email=True,
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action=f"scholarship_app_{payload.decision.lower().replace(' ', '_')}",
            resource_type="scholarship_application",
            resource_id=app_id,
        )
        return serialize_doc(updated) or {}


scholarship_service = ScholarshipService()
