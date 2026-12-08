import secrets
from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ForbiddenException, NotFoundException
from app.core.security import utc_now
from app.models.enums import NotificationCategory, UserRole
from app.schemas.placement_alumni_support import (
    FeedbackCreateSchema,
    GrievanceCreateSchema,
    GrievanceRespondSchema,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import dispatch_notification, notify_admins
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class GrievanceFeedbackService:
    async def submit_feedback(
        self, db: Any, current_user: Dict[str, Any], payload: FeedbackCreateSchema
    ) -> Dict[str, Any]:
        now = utc_now()
        doc: Dict[str, Any] = {
            "category": payload.category,
            "subject": payload.subject.strip(),
            "rating": int(payload.rating),
            "comments": payload.comments.strip(),
            "department_code": payload.department_code.strip().upper() if payload.department_code else None,
            "semester_number": payload.semester_number,
            "is_anonymous": bool(payload.is_anonymous),
            "created_at": now,
        }
        # Strictly omit ALL submitter identifiers when anonymous so identity cannot be traced.
        if not payload.is_anonymous:
            doc["user_id"] = current_user["_id"]
            doc["submitter_name"] = current_user.get("full_name")
            doc["submitter_role"] = current_user.get("role")

        res = await db["feedback"].insert_one(doc)
        doc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id="anonymous" if payload.is_anonymous else str(current_user["_id"]),
            actor_role="anonymous" if payload.is_anonymous else current_user.get("role", "student"),
            action="feedback_submitted",
            resource_type="feedback",
            resource_id=str(doc["_id"]),
            details={"category": doc["category"], "is_anonymous": doc["is_anonymous"], "rating": doc["rating"]},
        )
        return serialize_doc(doc) or {}

    async def list_feedback(
        self, db: Any, category: Optional[str] = None
    ) -> Dict[str, Any]:
        query: Dict[str, Any] = {}
        if category:
            query["category"] = category
        docs = await db["feedback"].find(query).sort("created_at", -1).to_list(500)
        cat_stats: Dict[str, Dict[str, Any]] = {}
        for d in docs:
            c = d.get("category", "General Suggestions")
            if c not in cat_stats:
                cat_stats[c] = {"count": 0, "rating_sum": 0}
            cat_stats[c]["count"] += 1
            cat_stats[c]["rating_sum"] += int(d.get("rating") or 0)
        summary = {
            k: {
                "count": v["count"],
                "avg_rating": round(v["rating_sum"] / v["count"], 2) if v["count"] else 0.0,
            }
            for k, v in cat_stats.items()
        }
        return {"items": serialize_list(docs), "summary": summary, "total": len(docs)}

    async def create_grievance(
        self, db: Any, current_user: Dict[str, Any], payload: GrievanceCreateSchema
    ) -> Dict[str, Any]:
        now = utc_now()
        ticket_id = f"MCAET-GRV-{secrets.token_hex(3).upper()}"
        doc: Dict[str, Any] = {
            "ticket_id": ticket_id,
            "category": payload.category,
            "subject": payload.subject.strip(),
            "description": payload.description.strip(),
            "priority": payload.priority,
            "assigned_department": (payload.assigned_department or "Administration").strip(),
            "is_anonymous": bool(payload.is_anonymous),
            "status": "Open",
            "resolution_history": [
                {
                    "status": "Open",
                    "response_message": "Grievance submitted",
                    "responder_name": "Anonymous Submitter" if payload.is_anonymous else current_user.get("full_name", "Submitter"),
                    "responder_role": "anonymous" if payload.is_anonymous else current_user.get("role", "student"),
                    "updated_at": now.isoformat(),
                }
            ],
            "created_at": now,
            "updated_at": now,
        }

        if payload.is_anonymous:
            if payload.attachment_doc_ids:
                raise AppException(
                    "Personal document attachments are disabled for anonymous grievances to protect submitter identity.",
                    status_code=400,
                    code="ANONYMOUS_ATTACHMENT_BLOCKED",
                )
            doc["attachment_doc_ids"] = []
        else:
            valid_doc_oids = []
            student = await db["students"].find_one({"user_id": current_user["_id"]}) if current_user.get("role") == "student" else None
            for did in payload.attachment_doc_ids:
                oid = to_object_id(did)
                d = await db["documents"].find_one({"_id": oid}) if oid else None
                if not d:
                    raise AppException("Referenced attachment document not found", status_code=400, code="INVALID_ATTACHMENT")
                if student and d.get("student_id") != student["_id"]:
                    raise AppException("Attachment does not belong to your account", status_code=403, code="FORBIDDEN_ATTACHMENT")
                valid_doc_oids.append(oid)
            doc["attachment_doc_ids"] = valid_doc_oids
            doc["user_id"] = current_user["_id"]
            if student:
                doc["student_id"] = student["_id"]
            doc["submitter_name"] = current_user.get("full_name")
            doc["submitter_email"] = current_user.get("email")
            doc["submitter_role"] = current_user.get("role")

        res = await db["grievance_tickets"].insert_one(doc)
        doc["_id"] = res.inserted_id

        await notify_admins(
            db,
            title=f"New Grievance ({ticket_id})",
            message=f"{doc['category']} submitted to {doc['assigned_department']} [{doc['priority']}].",
            category=NotificationCategory.GRIEVANCE,
            related_entity_type="grievance_ticket",
            related_entity_id=str(doc["_id"]),
            event_key_prefix=f"grievance_create:{doc['_id']}",
        )
        await log_audit_event(
            db,
            actor_user_id="anonymous" if payload.is_anonymous else str(current_user["_id"]),
            actor_role="anonymous" if payload.is_anonymous else current_user.get("role", "student"),
            action="grievance_created",
            resource_type="grievance_ticket",
            resource_id=str(doc["_id"]),
            details={"ticket_id": ticket_id, "category": doc["category"], "is_anonymous": doc["is_anonymous"]},
        )
        return serialize_doc(doc) or {}

    async def list_my_grievances(self, db: Any, current_user: Dict[str, Any]) -> List[Dict[str, Any]]:
        docs = (
            await db["grievance_tickets"]
            .find({"user_id": current_user["_id"]})
            .sort("created_at", -1)
            .to_list(200)
        )
        return serialize_list(docs)

    async def track_ticket(self, db: Any, ticket_id: str) -> Dict[str, Any]:
        doc = await db["grievance_tickets"].find_one({"ticket_id": ticket_id.strip().upper()})
        if not doc:
            raise NotFoundException("Grievance ticket not found")
        return {
            "id": str(doc["_id"]),
            "ticket_id": doc["ticket_id"],
            "category": doc.get("category"),
            "subject": doc.get("subject"),
            "priority": doc.get("priority"),
            "assigned_department": doc.get("assigned_department"),
            "status": doc.get("status"),
            "is_anonymous": bool(doc.get("is_anonymous")),
            "resolution_history": doc.get("resolution_history") or [],
            "updated_at": doc.get("updated_at").isoformat() if doc.get("updated_at") else None,
        }

    async def _get_approved_professor(self, db: Any, user: Dict[str, Any]) -> Dict[str, Any]:
        prof = await db["professors"].find_one({"user_id": user["_id"]})
        if not prof or prof.get("approval_status") != "approved":
            raise ForbiddenException("Approved faculty profile required to access department grievances")
        return prof

    async def list_grievances_staff(
        self,
        db: Any,
        staff_user: Dict[str, Any],
        status_filter: Optional[str] = None,
        category: Optional[str] = None,
        assigned_department: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if status_filter:
            query["status"] = status_filter
        if category:
            query["category"] = category

        if staff_user.get("role") == UserRole.PROFESSOR.value:
            prof = await self._get_approved_professor(db, staff_user)
            prof_dept = str(prof.get("department_code") or prof.get("department") or "").strip().upper()
            docs = await db["grievance_tickets"].find(query).sort("created_at", -1).to_list(400)
            scoped = [
                d for d in docs if str(d.get("assigned_department") or "").strip().upper() == prof_dept
            ]
            return serialize_list(scoped)

        if assigned_department:
            query["assigned_department"] = assigned_department.strip()
        docs = await db["grievance_tickets"].find(query).sort("created_at", -1).to_list(500)
        return serialize_list(docs)

    async def respond_grievance(
        self,
        db: Any,
        staff_user: Dict[str, Any],
        ticket_obj_id: str,
        payload: GrievanceRespondSchema,
    ) -> Dict[str, Any]:
        oid = to_object_id(ticket_obj_id)
        doc = await db["grievance_tickets"].find_one({"_id": oid}) if oid else None
        if not doc:
            raise NotFoundException("Grievance ticket not found")

        if staff_user.get("role") == UserRole.PROFESSOR.value:
            prof = await self._get_approved_professor(db, staff_user)
            prof_dept = str(prof.get("department_code") or prof.get("department") or "").strip().upper()
            if str(doc.get("assigned_department") or "").strip().upper() != prof_dept:
                raise ForbiddenException("You can only respond to grievances assigned to your department")

        now = utc_now()
        history = list(doc.get("resolution_history") or [])
        history.append(
            {
                "status": payload.status,
                "response_message": payload.response_message.strip(),
                "responder_name": staff_user.get("full_name", "Staff"),
                "responder_role": staff_user.get("role", "admin"),
                "updated_at": now.isoformat(),
            }
        )
        updates: Dict[str, Any] = {
            "status": payload.status,
            "resolution_history": history,
            "updated_at": now,
        }
        if payload.assigned_department and staff_user.get("role") == UserRole.ADMIN.value:
            updates["assigned_department"] = payload.assigned_department.strip()

        await db["grievance_tickets"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["grievance_tickets"].find_one({"_id": oid})

        if doc.get("user_id") and not doc.get("is_anonymous"):
            await dispatch_notification(
                db,
                user_id=doc["user_id"],
                title=f"Grievance Update ({doc['ticket_id']})",
                message=f"Your grievance status is now '{payload.status}': {payload.response_message.strip()[:120]}",
                category=NotificationCategory.GRIEVANCE,
                related_entity_type="grievance_ticket",
                related_entity_id=str(oid),
                event_key=f"grievance_resp:{oid}:{payload.status}:{len(history)}",
            )

        await log_audit_event(
            db,
            actor_user_id=str(staff_user["_id"]),
            actor_role=staff_user.get("role", "admin"),
            action="grievance_responded",
            resource_type="grievance_ticket",
            resource_id=str(oid),
            details={"ticket_id": doc.get("ticket_id"), "status": payload.status},
        )
        return serialize_doc(updated) or {}


grievance_feedback_service = GrievanceFeedbackService()
