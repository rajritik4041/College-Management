import secrets
from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from app.core.permissions import student_matches_assignments
from app.core.security import utc_now
from app.models.enums import NotificationCategory, SupportTicketStatus, UserRole
from app.schemas.support_erp import SupportTicketCreateSchema, SupportTicketReviewSchema
from app.services.audit_service import log_audit_event
from app.services.notification_service import dispatch_notification, notify_admins
from app.utils.mongo import serialize_doc, serialize_list, to_object_id

ADMIN_ONLY_TICKET_CATEGORIES = {
    "Name correction",
    "Enrollment correction",
    "Department correction",
    "Programme correction",
    "Technical support",
}


class HelpdeskService:
    async def create_ticket(
        self,
        db: Any,
        student_user: Dict[str, Any],
        student: Dict[str, Any],
        payload: SupportTicketCreateSchema,
    ) -> Dict[str, Any]:
        doc_oid = None
        doc_filename = None
        if payload.supporting_doc_id:
            doc_oid = to_object_id(payload.supporting_doc_id)
            doc = await db["documents"].find_one({"_id": doc_oid, "owner_user_id": student_user["_id"], "is_active": True}) if doc_oid else None
            if not doc:
                raise AppException("Supporting document not found in your vault", status_code=400, code="INVALID_SUPPORTING_DOC")
            doc_filename = doc.get("original_filename")

        now = utc_now()
        ticket_id = f"MCAET-TKT-{secrets.token_hex(3).upper()}"
        assigned_authority = "admin" if payload.category in ADMIN_ONLY_TICKET_CATEGORIES else "faculty"

        ticket = {
            "ticket_id": ticket_id,
            "student_id": student["_id"],
            "user_id": student_user["_id"],
            "student_name": student.get("full_name", ""),
            "enrollment_number": student.get("enrollment_number", ""),
            "department_code": student.get("department_code", ""),
            "programme_code": student.get("programme_code", ""),
            "category": payload.category,
            "subject": payload.subject.strip(),
            "description": payload.description.strip(),
            "requested_value": payload.requested_value.strip() if payload.requested_value else None,
            "supporting_doc_id": str(doc_oid) if doc_oid else None,
            "supporting_doc_filename": doc_filename,
            "status": SupportTicketStatus.PENDING.value,
            "assigned_authority": assigned_authority,
            "response_text": None,
            "applied_change": None,
            "history": [
                {
                    "from_status": None,
                    "to_status": SupportTicketStatus.PENDING.value,
                    "actor_user_id": str(student_user["_id"]),
                    "actor_role": "student",
                    "note": "Helpdesk ticket submitted (verified records unchanged until approval)",
                    "timestamp": now.isoformat(),
                }
            ],
            "created_at": now,
            "updated_at": now,
        }
        res = await db["support_tickets"].insert_one(ticket)
        ticket["_id"] = res.inserted_id

        await notify_admins(
            db,
            title=f"New Helpdesk Ticket: {ticket_id}",
            message=f"{student['full_name']} ({student['enrollment_number']}) raised '{payload.category}': {payload.subject}",
            category=NotificationCategory.HELPDESK,
            related_entity_type="support_ticket",
            related_entity_id=str(ticket["_id"]),
            event_key_prefix=f"tkt_new_{ticket_id}",
        )

        if assigned_authority == "faculty":
            assignments = await db["professor_assignments"].find(
                {"department_code": student["department_code"], "is_active": True}
            ).to_list(length=50)
            for asgn in assignments:
                if student_matches_assignments(student, [asgn]):
                    await dispatch_notification(
                        db,
                        user_id=asgn["professor_user_id"],
                        title=f"Student Helpdesk Ticket: {ticket_id}",
                        message=f"{student['full_name']} requested '{payload.category}'.",
                        category=NotificationCategory.HELPDESK,
                        related_entity_type="support_ticket",
                        related_entity_id=str(ticket["_id"]),
                        event_key=f"tkt_fac_{ticket_id}_{asgn['professor_user_id']}",
                        send_email=False,
                    )

        await log_audit_event(
            db,
            actor_user_id=str(student_user["_id"]),
            actor_role="student",
            action="helpdesk_ticket_created",
            resource_type="support_ticket",
            resource_id=str(ticket["_id"]),
            details={"ticket_id": ticket_id, "category": payload.category},
        )
        return serialize_doc(ticket) or {}

    async def list_my_tickets(self, db: Any, student_id: Any) -> List[Dict[str, Any]]:
        rows = await db["support_tickets"].find({"student_id": student_id}).sort("created_at", -1).to_list(length=200)
        return serialize_list(rows)

    async def list_staff_tickets(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        assignments: List[Dict[str, Any]],
        *,
        status_filter: Optional[str] = None,
        category_filter: Optional[str] = None,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 40,
    ) -> Dict[str, Any]:
        query: Dict[str, Any] = {}
        if status_filter:
            query["status"] = status_filter.strip()
        if category_filter:
            query["category"] = category_filter.strip()

        all_rows = await db["support_tickets"].find(query).sort("created_at", -1).to_list(length=1000)
        filtered: List[Dict[str, Any]] = []
        student_cache: Dict[str, Optional[Dict[str, Any]]] = {}

        for row in all_rows:
            if actor_user["role"] == UserRole.PROFESSOR.value:
                sid = str(row["student_id"])
                if sid not in student_cache:
                    student_cache[sid] = await db["students"].find_one({"_id": row["student_id"]})
                st = student_cache[sid]
                if not st or not student_matches_assignments(st, assignments):
                    continue
            if search:
                q = search.strip().lower()
                hay = f"{row.get('ticket_id', '')} {row.get('student_name', '')} {row.get('enrollment_number', '')} {row.get('subject', '')} {row.get('category', '')}".lower()
                if q not in hay:
                    continue
            filtered.append(row)

        total = len(filtered)
        skip = (max(1, page) - 1) * page_size
        return {
            "items": serialize_list(filtered[skip : skip + page_size]),
            "total": total,
            "page": page,
            "page_size": page_size,
        }

    async def _apply_approved_change(
        self,
        db: Any,
        ticket: Dict[str, Any],
        student: Dict[str, Any],
        new_val: str,
    ) -> Optional[Dict[str, Any]]:
        cat = ticket["category"]
        clean = new_val.strip()
        if not clean:
            return None

        now = utc_now()
        if cat == "Name correction":
            old_val = student.get("full_name")
            await db["students"].update_one(
                {"_id": student["_id"]},
                {"$set": {"full_name": clean, "personal_info.full_name": clean, "updated_at": now}},
            )
            await db["users"].update_one({"_id": student["user_id"]}, {"$set": {"full_name": clean, "updated_at": now}})
            return {"field": "full_name", "from": old_val, "to": clean}

        if cat == "Father's Name correction":
            old_val = (student.get("personal_info") or {}).get("father_name")
            await db["students"].update_one(
                {"_id": student["_id"]},
                {"$set": {"personal_info.father_name": clean, "updated_at": now}},
            )
            return {"field": "personal_info.father_name", "from": old_val, "to": clean}

        if cat == "Mother's Name correction":
            old_val = (student.get("personal_info") or {}).get("mother_name")
            await db["students"].update_one(
                {"_id": student["_id"]},
                {"$set": {"personal_info.mother_name": clean, "updated_at": now}},
            )
            return {"field": "personal_info.mother_name", "from": old_val, "to": clean}

        if cat == "Date of Birth correction":
            old_val = (student.get("personal_info") or {}).get("date_of_birth")
            await db["students"].update_one(
                {"_id": student["_id"]},
                {"$set": {"personal_info.date_of_birth": clean, "updated_at": now}},
            )
            return {"field": "personal_info.date_of_birth", "from": old_val, "to": clean}

        if cat == "Address correction":
            old_val = (student.get("personal_info") or {}).get("permanent_address")
            await db["students"].update_one(
                {"_id": student["_id"]},
                {"$set": {"personal_info.permanent_address": clean, "personal_info.current_address": clean, "updated_at": now}},
            )
            return {"field": "personal_info.permanent_address", "from": old_val, "to": clean}

        if cat == "Enrollment correction":
            enr = clean.upper()
            dup = await db["students"].find_one({"enrollment_number": enr, "_id": {"$ne": student["_id"]}})
            if dup:
                raise ConflictException(f"Enrollment number {enr} is already assigned to another student.")
            old_val = student.get("enrollment_number")
            await db["students"].update_one(
                {"_id": student["_id"]},
                {"$set": {"enrollment_number": enr, "admission_info.enrollment_number": enr, "updated_at": now}},
            )
            return {"field": "enrollment_number", "from": old_val, "to": enr}

        if cat == "Department correction":
            dept = clean.upper()
            if not await db["departments"].find_one({"code": dept}):
                raise AppException(f"Invalid department code '{dept}'", status_code=400, code="INVALID_DEPARTMENT")
            old_val = student.get("department_code")
            await db["students"].update_one(
                {"_id": student["_id"]},
                {"$set": {"department_code": dept, "admission_info.department_code": dept, "updated_at": now}},
            )
            return {"field": "department_code", "from": old_val, "to": dept}

        if cat == "Programme correction":
            prog_code = clean.upper()
            prog = await db["programmes"].find_one({"code": prog_code})
            if not prog:
                raise AppException(f"Invalid programme code '{prog_code}'", status_code=400, code="INVALID_PROGRAMME")
            old_val = student.get("programme_code")
            await db["students"].update_one(
                {"_id": student["_id"]},
                {
                    "$set": {
                        "programme_code": prog_code,
                        "programme_level": prog["level"],
                        "admission_info.programme_code": prog_code,
                        "updated_at": now,
                    }
                },
            )
            return {"field": "programme_code", "from": old_val, "to": prog_code}

        return None

    async def review_ticket(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        assignments: List[Dict[str, Any]],
        ticket_id_or_oid: str,
        payload: SupportTicketReviewSchema,
    ) -> Dict[str, Any]:
        oid = to_object_id(ticket_id_or_oid)
        ticket = (
            await db["support_tickets"].find_one({"_id": oid})
            if oid
            else await db["support_tickets"].find_one({"ticket_id": ticket_id_or_oid.strip().upper()})
        )
        if not ticket:
            raise NotFoundException("Support ticket not found")

        student = await db["students"].find_one({"_id": ticket["student_id"]})
        if not student:
            raise NotFoundException("Student record not found")

        if actor_user["role"] == UserRole.PROFESSOR.value:
            if not student_matches_assignments(student, assignments):
                raise ForbiddenException("Student ticket is outside your assigned faculty scope.")
            if payload.apply_requested_change and ticket["category"] in ADMIN_ONLY_TICKET_CATEGORIES:
                raise ForbiddenException(
                    f"Only Administrator can approve/apply '{ticket['category']}' changes.",
                    code="ADMIN_REQUIRED_FOR_IDENTITY_CHANGE",
                )

        now = utc_now()
        old_status = ticket.get("status", SupportTicketStatus.PENDING.value)
        applied_change = ticket.get("applied_change")

        if payload.status in (SupportTicketStatus.APPROVED.value, SupportTicketStatus.RESOLVED.value) and payload.apply_requested_change:
            if ticket.get("requested_value"):
                applied_change = await self._apply_approved_change(db, ticket, student, ticket["requested_value"])

        history = list(ticket.get("history") or [])
        history.append(
            {
                "from_status": old_status,
                "to_status": payload.status,
                "actor_user_id": str(actor_user["_id"]),
                "actor_role": actor_user["role"],
                "note": payload.response_text.strip(),
                "applied_change": applied_change,
                "timestamp": now.isoformat(),
            }
        )

        updates: Dict[str, Any] = {
            "status": payload.status,
            "response_text": payload.response_text.strip(),
            "applied_change": applied_change,
            "history": history,
            "reviewed_by_user_id": actor_user["_id"],
            "updated_at": now,
        }
        if payload.assigned_authority:
            updates["assigned_authority"] = payload.assigned_authority

        await db["support_tickets"].update_one({"_id": ticket["_id"]}, {"$set": updates})
        updated = await db["support_tickets"].find_one({"_id": ticket["_id"]})

        await dispatch_notification(
            db,
            user_id=student["user_id"],
            title=f"Ticket {ticket['ticket_id']}: {payload.status}",
            message=f"Your helpdesk ticket ({ticket['category']}) status is now {payload.status}. Response: {payload.response_text.strip()}",
            category=NotificationCategory.HELPDESK,
            related_entity_type="support_ticket",
            related_entity_id=str(ticket["_id"]),
            event_key=f"tkt_rev_{ticket['ticket_id']}_{payload.status}_{len(history)}",
            send_email=True,
            email_subtitle=f"Helpdesk Ticket {ticket['ticket_id']}",
        )

        await log_audit_event(
            db,
            actor_user_id=str(actor_user["_id"]),
            actor_role=actor_user["role"],
            action="helpdesk_ticket_reviewed",
            resource_type="support_ticket",
            resource_id=str(ticket["_id"]),
            details={
                "ticket_id": ticket["ticket_id"],
                "status": payload.status,
                "applied_change": applied_change,
            },
        )
        return serialize_doc(updated) or {}


helpdesk_service = HelpdeskService()
