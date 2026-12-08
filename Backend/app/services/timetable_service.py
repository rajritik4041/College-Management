from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ConflictException, NotFoundException
from app.core.security import utc_now
from app.models.enums import ProfessorApprovalStatus, UserRole
from app.schemas.academic_ops import TimetableSlotCreateSchema, TimetableSlotUpdateSchema
from app.services.audit_service import log_audit_event
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


def _to_minutes(hhmm: str) -> int:
    hh, mm = map(int, hhmm.split(":"))
    return hh * 60 + mm


def _times_overlap(s1: str, e1: str, s2: str, e2: str) -> bool:
    return _to_minutes(s1) < _to_minutes(e2) and _to_minutes(e1) > _to_minutes(s2)


class TimetableService:
    async def _check_conflicts(
        self,
        db: Any,
        *,
        academic_session: str,
        day_of_week: str,
        start_time: str,
        end_time: str,
        faculty_id: Any,
        classroom: str,
        department_code: str,
        programme_code: str,
        semester_number: int,
        section_name: str,
        exclude_slot_id: Optional[Any] = None,
    ) -> None:
        same_day_slots = await db["timetables"].find(
            {"academic_session": academic_session, "day_of_week": day_of_week}
        ).to_list(length=1000)

        for slot in same_day_slots:
            if exclude_slot_id and slot["_id"] == exclude_slot_id:
                continue
            if not _times_overlap(start_time, end_time, slot["start_time"], slot["end_time"]):
                continue

            if slot.get("faculty_id") == faculty_id:
                raise ConflictException(
                    f"Faculty conflict on {day_of_week} ({start_time}-{end_time}): already assigned to {slot['subject_code']} in {slot['classroom']}.",
                    code="TIMETABLE_FACULTY_CONFLICT",
                )
            if (slot.get("classroom") or "").strip().lower() == classroom.strip().lower():
                raise ConflictException(
                    f"Classroom conflict: Room '{classroom}' is already occupied on {day_of_week} ({slot['start_time']}-{slot['end_time']}).",
                    code="TIMETABLE_CLASSROOM_CONFLICT",
                )
            if (
                slot.get("department_code") == department_code
                and slot.get("programme_code") == programme_code
                and int(slot.get("semester_number") or 0) == int(semester_number)
                and slot.get("section_name") == section_name
            ):
                raise ConflictException(
                    f"Section conflict: {department_code} Sem {semester_number} Sec {section_name} already has {slot['subject_code']} at this time.",
                    code="TIMETABLE_SECTION_CONFLICT",
                )

    async def create_slot(self, db: Any, admin_user: Dict[str, Any], payload: TimetableSlotCreateSchema) -> Dict[str, Any]:
        fac_oid = to_object_id(payload.faculty_id)
        if fac_oid is None:
            raise AppException("Invalid faculty ID", status_code=400, code="INVALID_FACULTY_ID")
        prof = await db["professors"].find_one({"_id": fac_oid})
        if not prof or prof.get("approval_status") != ProfessorApprovalStatus.APPROVED.value:
            raise AppException("Selected faculty member is not approved or does not exist", status_code=400, code="FACULTY_NOT_APPROVED")

        dept = payload.department_code.strip().upper()
        prog = payload.programme_code.strip().upper()
        sec = payload.section_name.strip().upper()
        session = payload.academic_session.strip()
        room = payload.classroom.strip()

        await self._check_conflicts(
            db,
            academic_session=session,
            day_of_week=payload.day_of_week,
            start_time=payload.start_time,
            end_time=payload.end_time,
            faculty_id=fac_oid,
            classroom=room,
            department_code=dept,
            programme_code=prog,
            semester_number=payload.semester_number,
            section_name=sec,
        )

        now = utc_now()
        doc: Dict[str, Any] = {
            "department_code": dept,
            "programme_code": prog,
            "semester_number": payload.semester_number,
            "section_name": sec,
            "academic_session": session,
            "subject_name": payload.subject_name.strip(),
            "subject_code": payload.subject_code.strip().upper(),
            "faculty_id": fac_oid,
            "faculty_name": prof.get("full_name", ""),
            "faculty_employee_id": prof.get("employee_id", ""),
            "classroom": room,
            "day_of_week": payload.day_of_week,
            "start_time": payload.start_time,
            "end_time": payload.end_time,
            "created_by_user_id": admin_user["_id"],
            "created_at": now,
            "updated_at": now,
        }
        res = await db["timetables"].insert_one(doc)
        doc["_id"] = res.inserted_id

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="timetable_slot_created",
            resource_type="timetable",
            resource_id=str(doc["_id"]),
            details={
                "subject_code": doc["subject_code"],
                "faculty_id": payload.faculty_id,
                "classroom": room,
                "day_of_week": payload.day_of_week,
                "time": f"{payload.start_time}-{payload.end_time}",
            },
        )
        return serialize_doc(doc) or {}

    async def update_slot(
        self,
        db: Any,
        admin_user: Dict[str, Any],
        slot_id: str,
        payload: TimetableSlotUpdateSchema,
    ) -> Dict[str, Any]:
        oid = to_object_id(slot_id)
        if oid is None:
            raise AppException("Invalid timetable slot ID", status_code=400, code="INVALID_SLOT_ID")
        existing = await db["timetables"].find_one({"_id": oid})
        if not existing:
            raise NotFoundException("Timetable slot not found")

        updates: Dict[str, Any] = {"updated_at": utc_now()}
        raw = payload.model_dump(exclude_none=True)
        for k, v in raw.items():
            if k == "subject_code":
                updates[k] = v.strip().upper()
            elif k == "faculty_id":
                fac_oid = to_object_id(v)
                prof = await db["professors"].find_one({"_id": fac_oid}) if fac_oid else None
                if not prof or prof.get("approval_status") != ProfessorApprovalStatus.APPROVED.value:
                    raise AppException("Selected faculty is not approved", status_code=400, code="FACULTY_NOT_APPROVED")
                updates["faculty_id"] = fac_oid
                updates["faculty_name"] = prof.get("full_name", "")
                updates["faculty_employee_id"] = prof.get("employee_id", "")
            else:
                updates[k] = v.strip() if isinstance(v, str) else v

        start_time = updates.get("start_time", existing["start_time"])
        end_time = updates.get("end_time", existing["end_time"])
        if _to_minutes(end_time) <= _to_minutes(start_time):
            raise AppException("End time must be after start time", status_code=400, code="INVALID_TIME_RANGE")

        await self._check_conflicts(
            db,
            academic_session=existing["academic_session"],
            day_of_week=updates.get("day_of_week", existing["day_of_week"]),
            start_time=start_time,
            end_time=end_time,
            faculty_id=updates.get("faculty_id", existing["faculty_id"]),
            classroom=updates.get("classroom", existing["classroom"]),
            department_code=existing["department_code"],
            programme_code=existing["programme_code"],
            semester_number=existing["semester_number"],
            section_name=existing["section_name"],
            exclude_slot_id=oid,
        )

        await db["timetables"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["timetables"].find_one({"_id": oid})
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="timetable_slot_updated",
            resource_type="timetable",
            resource_id=slot_id,
        )
        return serialize_doc(updated) or {}

    async def delete_slot(self, db: Any, admin_user: Dict[str, Any], slot_id: str) -> None:
        oid = to_object_id(slot_id)
        if oid is None:
            raise AppException("Invalid timetable slot ID", status_code=400, code="INVALID_SLOT_ID")
        res = await db["timetables"].delete_one({"_id": oid})
        if res.deleted_count == 0:
            raise NotFoundException("Timetable slot not found")
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="timetable_slot_deleted",
            resource_type="timetable",
            resource_id=slot_id,
        )

    async def get_my_timetable(self, db: Any, current_user: Dict[str, Any], academic_session: Optional[str] = None) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if academic_session:
            query["academic_session"] = academic_session.strip()

        if current_user["role"] == UserRole.STUDENT.value:
            student = await db["students"].find_one({"user_id": current_user["_id"]})
            if not student:
                return []
            query.update(
                {
                    "department_code": student["department_code"],
                    "programme_code": student["programme_code"],
                    "semester_number": int(student.get("current_semester") or 1),
                    "section_name": student["section_name"],
                }
            )
        elif current_user["role"] == UserRole.PROFESSOR.value:
            prof = await db["professors"].find_one({"user_id": current_user["_id"]})
            if not prof:
                return []
            query["faculty_id"] = prof["_id"]

        rows = await db["timetables"].find(query).sort([("day_of_week", 1), ("start_time", 1)]).to_list(length=500)
        day_order = {"Monday": 1, "Tuesday": 2, "Wednesday": 3, "Thursday": 4, "Friday": 5, "Saturday": 6}
        rows.sort(key=lambda r: (day_order.get(r.get("day_of_week", ""), 9), _to_minutes(r.get("start_time", "00:00"))))
        return serialize_list(rows)

    async def list_admin_timetables(
        self,
        db: Any,
        *,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        semester_number: Optional[int] = None,
        section_name: Optional[str] = None,
        academic_session: Optional[str] = None,
        faculty_id: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if department_code:
            query["department_code"] = department_code.strip().upper()
        if programme_code:
            query["programme_code"] = programme_code.strip().upper()
        if semester_number is not None:
            query["semester_number"] = int(semester_number)
        if section_name:
            query["section_name"] = section_name.strip().upper()
        if academic_session:
            query["academic_session"] = academic_session.strip()
        if faculty_id:
            fac_oid = to_object_id(faculty_id)
            if fac_oid:
                query["faculty_id"] = fac_oid

        rows = await db["timetables"].find(query).to_list(length=1000)
        day_order = {"Monday": 1, "Tuesday": 2, "Wednesday": 3, "Thursday": 4, "Friday": 5, "Saturday": 6}
        rows.sort(key=lambda r: (day_order.get(r.get("day_of_week", ""), 9), _to_minutes(r.get("start_time", "00:00"))))
        return serialize_list(rows)


timetable_service = TimetableService()
