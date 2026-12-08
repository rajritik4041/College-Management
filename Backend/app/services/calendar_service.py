from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, NotFoundException
from app.core.security import utc_now
from app.models.enums import NotificationCategory, UserRole
from app.schemas.academic_ops import CalendarEventCreateSchema, CalendarEventUpdateSchema
from app.services.audit_service import log_audit_event
from app.services.notification_service import dispatch_notification
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class CalendarService:
    async def create_event(self, db: Any, admin_user: Dict[str, Any], payload: CalendarEventCreateSchema) -> Dict[str, Any]:
        now = utc_now()
        doc: Dict[str, Any] = {
            "title": payload.title.strip(),
            "description": payload.description.strip(),
            "event_type": payload.event_type,
            "academic_session": payload.academic_session.strip(),
            "start_date": payload.start_date.strip(),
            "end_date": (payload.end_date or payload.start_date).strip(),
            "department_code": payload.department_code.strip().upper() if payload.department_code else None,
            "programme_code": payload.programme_code.strip().upper() if payload.programme_code else None,
            "semester_number": payload.semester_number,
            "created_by_user_id": admin_user["_id"],
            "created_at": now,
            "updated_at": now,
        }
        res = await db["academic_calendar"].insert_one(doc)
        doc["_id"] = res.inserted_id

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="calendar_event_created",
            resource_type="academic_calendar",
            resource_id=str(doc["_id"]),
            details={"title": doc["title"], "event_type": doc["event_type"], "start_date": doc["start_date"]},
        )

        if payload.notify_users and doc["event_type"] in ("examination", "practical_exam", "assignment_deadline"):
            await self._notify_calendar_event(db, doc, prefix="cal_create")

        return serialize_doc(doc) or {}

    async def _notify_calendar_event(self, db: Any, ev: Dict[str, Any], prefix: str) -> None:
        query: Dict[str, Any] = {"approval_status": "APPROVED"}
        if ev.get("department_code"):
            query["department_code"] = ev["department_code"]
        if ev.get("programme_code"):
            query["programme_code"] = ev["programme_code"]
        if ev.get("semester_number") is not None:
            query["current_semester"] = int(ev["semester_number"])

        students = await db["students"].find(query).to_list(length=5000)
        event_key = f"{prefix}_{ev['_id']}_{ev['start_date']}"
        label = ev["event_type"].replace("_", " ").title()
        for s in students:
            if s.get("user_id"):
                await dispatch_notification(
                    db,
                    user_id=s["user_id"],
                    title=f"{label}: {ev['title']}",
                    message=f"{label} scheduled on {ev['start_date']} (Session {ev['academic_session']}). {ev.get('description', '')[:160]}",
                    category=NotificationCategory.ACADEMIC_CALENDAR,
                    related_entity_type="academic_calendar",
                    related_entity_id=str(ev["_id"]),
                    event_key=event_key,
                    send_email=True,
                    email_subtitle=f"Academic Calendar Update • {label}",
                )

    async def update_event(
        self,
        db: Any,
        admin_user: Dict[str, Any],
        event_id: str,
        payload: CalendarEventUpdateSchema,
    ) -> Dict[str, Any]:
        oid = to_object_id(event_id)
        if oid is None:
            raise AppException("Invalid event ID", status_code=400, code="INVALID_EVENT_ID")
        existing = await db["academic_calendar"].find_one({"_id": oid})
        if not existing:
            raise NotFoundException("Calendar event not found")

        updates: Dict[str, Any] = {"updated_at": utc_now()}
        for k, v in payload.model_dump(exclude_none=True).items():
            if k in ("department_code", "programme_code") and isinstance(v, str):
                updates[k] = v.strip().upper() or None
            else:
                updates[k] = v.strip() if isinstance(v, str) else v

        await db["academic_calendar"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["academic_calendar"].find_one({"_id": oid})
        assert updated is not None

        if updated.get("event_type") in ("examination", "practical_exam"):
            await self._notify_calendar_event(db, updated, prefix="cal_update")

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="calendar_event_updated",
            resource_type="academic_calendar",
            resource_id=event_id,
        )
        return serialize_doc(updated) or {}

    async def delete_event(self, db: Any, admin_user: Dict[str, Any], event_id: str) -> None:
        oid = to_object_id(event_id)
        if oid is None:
            raise AppException("Invalid event ID", status_code=400, code="INVALID_EVENT_ID")
        res = await db["academic_calendar"].delete_one({"_id": oid})
        if res.deleted_count == 0:
            raise NotFoundException("Calendar event not found")
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="calendar_event_deleted",
            resource_type="academic_calendar",
            resource_id=event_id,
        )

    async def list_events(
        self,
        db: Any,
        current_user: Dict[str, Any],
        *,
        academic_session: Optional[str] = None,
        event_type: Optional[str] = None,
        department_code: Optional[str] = None,
        semester_number: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if academic_session:
            query["academic_session"] = academic_session.strip()
        if event_type:
            query["event_type"] = event_type.strip()

        rows = await db["academic_calendar"].find(query).sort("start_date", 1).to_list(length=500)

        student = None
        if current_user["role"] == UserRole.STUDENT.value:
            student = await db["students"].find_one({"user_id": current_user["_id"]})

        filtered: List[Dict[str, Any]] = []
        for r in rows:
            if department_code and r.get("department_code") and r["department_code"] != department_code.strip().upper():
                continue
            if semester_number is not None and r.get("semester_number") is not None and int(r["semester_number"]) != int(semester_number):
                continue
            if student:
                if r.get("department_code") and r["department_code"] != student.get("department_code"):
                    continue
                if r.get("programme_code") and r["programme_code"] != student.get("programme_code"):
                    continue
                if r.get("semester_number") is not None and int(r["semester_number"]) != int(student.get("current_semester") or 0):
                    continue
            filtered.append(r)

        return serialize_list(filtered)


calendar_service = CalendarService()
