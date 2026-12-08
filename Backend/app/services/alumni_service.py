from typing import Any, Dict, List, Optional

from app.core.exceptions import ConflictException, NotFoundException
from app.core.security import utc_now
from app.models.enums import NotificationCategory
from app.schemas.placement_alumni_support import (
    AlumniEventCreateSchema,
    AlumniProfileUpdateSchema,
    AlumniRegisterSchema,
    AlumniVerifySchema,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import dispatch_notification, notify_admins
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class AlumniService:
    async def _find_historical_student(
        self, db: Any, enrollment_number: Optional[str], email: str
    ) -> Optional[Dict[str, Any]]:
        if enrollment_number and enrollment_number.strip():
            stu = await db["students"].find_one({"enrollment_number": enrollment_number.strip()})
            if stu:
                return stu
        user = await db["users"].find_one({"email": email.strip().lower()})
        if user:
            stu = await db["students"].find_one({"user_id": user["_id"]})
            if stu:
                return stu
        return None

    async def register_alumni(
        self, db: Any, current_user: Optional[Dict[str, Any]], payload: AlumniRegisterSchema
    ) -> Dict[str, Any]:
        norm_email = payload.email.strip().lower()
        existing = await db["alumni"].find_one({"email": norm_email})
        if existing:
            raise ConflictException("An alumni profile with this email already exists")
        if current_user:
            existing_user = await db["alumni"].find_one({"user_id": current_user["_id"]})
            if existing_user:
                raise ConflictException("You have already registered an alumni profile")

        hist_student = await self._find_historical_student(db, payload.enrollment_number, norm_email)
        now = utc_now()
        doc: Dict[str, Any] = {
            "full_name": payload.full_name.strip(),
            "email": norm_email,
            "phone": payload.phone.strip() if payload.phone else None,
            "enrollment_number": payload.enrollment_number.strip() if payload.enrollment_number else None,
            "department_code": payload.department_code.strip().upper(),
            "programme_code": payload.programme_code.strip().upper(),
            "graduation_year": int(payload.graduation_year),
            "current_company": payload.current_company.strip() if payload.current_company else None,
            "job_title": payload.job_title.strip() if payload.job_title else None,
            "location": payload.location.strip() if payload.location else None,
            "linkedin_url": payload.linkedin_url.strip() if payload.linkedin_url else None,
            "achievements": payload.achievements.strip() if payload.achievements else None,
            "mentorship_available": bool(payload.mentorship_available),
            "public_consent": payload.public_consent.model_dump(),
            "historical_match_found": bool(hist_student),
            "matched_student_id": hist_student["_id"] if hist_student else None,
            "verification_status": "Pending Admin Approval",
            "verification_remarks": None,
            "created_at": now,
            "updated_at": now,
        }
        if current_user:
            doc["user_id"] = current_user["_id"]

        res = await db["alumni"].insert_one(doc)
        doc["_id"] = res.inserted_id

        await notify_admins(
            db,
            title="New Alumni Registration",
            message=f"{doc['full_name']} ({doc['department_code']}, Class of {doc['graduation_year']}) submitted an alumni profile.",
            category=NotificationCategory.ALUMNI,
            related_entity_type="alumni",
            related_entity_id=str(doc["_id"]),
            event_key_prefix=f"alumni_register:{doc['_id']}",
        )
        await log_audit_event(
            db,
            actor_user_id=str(current_user["_id"]) if current_user else norm_email,
            actor_role=current_user.get("role", "public") if current_user else "public",
            action="alumni_registered",
            resource_type="alumni",
            resource_id=str(doc["_id"]),
            details={"historical_match_found": doc["historical_match_found"]},
        )
        return serialize_doc(doc) or {}

    async def get_my_alumni_profile(self, db: Any, current_user: Dict[str, Any]) -> Dict[str, Any]:
        doc = await db["alumni"].find_one({"user_id": current_user["_id"]})
        if not doc and current_user.get("email"):
            doc = await db["alumni"].find_one({"email": current_user["email"].strip().lower()})
        if not doc:
            raise NotFoundException("Alumni profile not found for your account")
        return serialize_doc(doc) or {}

    async def update_my_alumni_profile(
        self, db: Any, current_user: Dict[str, Any], payload: AlumniProfileUpdateSchema
    ) -> Dict[str, Any]:
        doc = await db["alumni"].find_one({"user_id": current_user["_id"]})
        if not doc and current_user.get("email"):
            doc = await db["alumni"].find_one({"email": current_user["email"].strip().lower()})
        if not doc:
            raise NotFoundException("Alumni profile not found for your account")

        updates: Dict[str, Any] = {"updated_at": utc_now()}
        raw = payload.model_dump(exclude_none=True)
        if "public_consent" in raw and payload.public_consent is not None:
            raw["public_consent"] = payload.public_consent.model_dump()
        updates.update(raw)
        await db["alumni"].update_one({"_id": doc["_id"]}, {"$set": updates})
        updated = await db["alumni"].find_one({"_id": doc["_id"]})
        await log_audit_event(
            db,
            actor_user_id=str(current_user["_id"]),
            actor_role=current_user.get("role", "student"),
            action="alumni_profile_consent_updated",
            resource_type="alumni",
            resource_id=str(doc["_id"]),
            details={"public_consent": updated.get("public_consent") if updated else None},
        )
        return serialize_doc(updated) or {}

    async def verify_alumni(
        self, db: Any, admin_user: Dict[str, Any], alumni_id: str, payload: AlumniVerifySchema
    ) -> Dict[str, Any]:
        oid = to_object_id(alumni_id)
        doc = await db["alumni"].find_one({"_id": oid}) if oid else None
        if not doc:
            raise NotFoundException("Alumni record not found")

        now = utc_now()
        updates = {
            "verification_status": payload.decision,
            "verification_remarks": payload.remarks,
            "verified_by_user_id": admin_user["_id"],
            "verified_at": now,
            "updated_at": now,
        }
        await db["alumni"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["alumni"].find_one({"_id": oid})
        if doc.get("user_id"):
            await dispatch_notification(
                db,
                user_id=doc["user_id"],
                title=f"Alumni Profile {payload.decision}",
                message=f"Your MCAET alumni profile has been marked {payload.decision}.",
                category=NotificationCategory.ALUMNI,
                related_entity_type="alumni",
                related_entity_id=str(oid),
                event_key=f"alumni_verify:{oid}:{payload.decision}",
            )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action=f"alumni_{payload.decision.lower()}",
            resource_type="alumni",
            resource_id=str(oid),
            details={"remarks": payload.remarks},
        )
        return serialize_doc(updated) or {}

    def _sanitize_for_non_admin(self, doc: Dict[str, Any]) -> Dict[str, Any]:
        consent = doc.get("public_consent") or {}
        sanitized: Dict[str, Any] = {
            "id": str(doc["_id"]),
            "full_name": doc.get("full_name"),
            "department_code": doc.get("department_code"),
            "programme_code": doc.get("programme_code"),
            "graduation_year": doc.get("graduation_year"),
            "mentorship_available": bool(doc.get("mentorship_available")),
            "achievements": doc.get("achievements"),
            "verification_status": doc.get("verification_status"),
            "public_consent": consent,
        }
        if consent.get("share_email"):
            sanitized["email"] = doc.get("email")
        if consent.get("share_phone"):
            sanitized["phone"] = doc.get("phone")
        if consent.get("share_company_role"):
            sanitized["current_company"] = doc.get("current_company")
            sanitized["job_title"] = doc.get("job_title")
        if consent.get("share_location"):
            sanitized["location"] = doc.get("location")
        if consent.get("share_linkedin"):
            sanitized["linkedin_url"] = doc.get("linkedin_url")
        return sanitized

    async def list_directory(
        self,
        db: Any,
        viewer_user: Dict[str, Any],
        department_code: Optional[str] = None,
        graduation_year: Optional[int] = None,
        verification_status: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        is_admin = viewer_user.get("role") == "admin"
        query: Dict[str, Any] = {}
        if not is_admin:
            query["verification_status"] = "Approved"
        elif verification_status:
            query["verification_status"] = verification_status
        if department_code:
            query["department_code"] = department_code.strip().upper()
        if graduation_year is not None:
            query["graduation_year"] = int(graduation_year)

        docs = await db["alumni"].find(query).sort("graduation_year", -1).to_list(500)
        if is_admin:
            return serialize_list(docs)

        visible: List[Dict[str, Any]] = []
        for d in docs:
            consent = d.get("public_consent") or {}
            if not consent.get("show_in_directory"):
                continue
            visible.append(self._sanitize_for_non_admin(d))
        return visible

    async def list_events(self, db: Any) -> List[Dict[str, Any]]:
        docs = await db["alumni_events"].find({}).sort("event_date", 1).to_list(200)
        return serialize_list(docs)

    async def create_event(
        self, db: Any, admin_user: Dict[str, Any], payload: AlumniEventCreateSchema
    ) -> Dict[str, Any]:
        now = utc_now()
        doc = {
            "title": payload.title.strip(),
            "event_type": payload.event_type,
            "event_date": payload.event_date.strip(),
            "start_time": payload.start_time.strip() if payload.start_time else None,
            "venue_or_link": payload.venue_or_link.strip(),
            "department_code": payload.department_code.strip().upper() if payload.department_code else None,
            "description": payload.description.strip(),
            "created_by_user_id": admin_user["_id"],
            "created_at": now,
        }
        res = await db["alumni_events"].insert_one(doc)
        doc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="alumni_event_created",
            resource_type="alumni_event",
            resource_id=str(doc["_id"]),
            details={"title": doc["title"], "event_date": doc["event_date"]},
        )
        return serialize_doc(doc) or {}

    async def delete_event(self, db: Any, admin_user: Dict[str, Any], event_id: str) -> Dict[str, Any]:
        oid = to_object_id(event_id)
        existing = await db["alumni_events"].find_one({"_id": oid}) if oid else None
        if not existing:
            raise NotFoundException("Alumni event not found")
        await db["alumni_events"].delete_one({"_id": oid})
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="alumni_event_deleted",
            resource_type="alumni_event",
            resource_id=str(oid),
            details={"title": existing.get("title")},
        )
        return {"deleted": True, "id": str(oid)}


alumni_service = AlumniService()
