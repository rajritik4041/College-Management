from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from app.core.permissions import student_matches_assignments
from app.core.security import utc_now
from app.models.enums import AccountApprovalStatus, NotificationCategory, UserRole
from app.schemas.academic_ops import AttendanceMarkSchema, AttendanceUpdateSchema
from app.services.audit_service import log_audit_event
from app.services.notification_service import dispatch_notification
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


def _ensure_faculty_scope(
    assignments: List[Dict[str, Any]],
    *,
    department_code: str,
    programme_code: str,
    section_name: str,
) -> None:
    if not any(
        a.get("is_active", True)
        and a["department_code"] == department_code
        and (not a.get("programme_code") or a["programme_code"] == programme_code)
        and (not a.get("section_name") or a["section_name"] == section_name)
        for a in assignments
    ):
        raise ForbiddenException(
            f"Attendance access forbidden for {department_code}/{programme_code}/Sec {section_name}: outside assigned faculty scope.",
            code="ATTENDANCE_SCOPE_FORBIDDEN",
        )


class AttendanceService:
    async def get_roster(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        assignments: List[Dict[str, Any]],
        *,
        department_code: str,
        programme_code: str,
        semester_number: int,
        section_name: str,
        subject_code: str,
        attendance_date: str,
        session_label: str = "Regular",
    ) -> List[Dict[str, Any]]:
        dept = department_code.strip().upper()
        prog = programme_code.strip().upper()
        sec = section_name.strip().upper()
        subj = subject_code.strip().upper()

        if actor_user["role"] == UserRole.PROFESSOR.value:
            _ensure_faculty_scope(assignments, department_code=dept, programme_code=prog, section_name=sec)

        students = await db["students"].find(
            {
                "department_code": dept,
                "programme_code": prog,
                "current_semester": int(semester_number),
                "section_name": sec,
                "approval_status": AccountApprovalStatus.APPROVED.value,
            }
        ).sort("enrollment_number", 1).to_list(length=300)

        existing_records = await db["attendance"].find(
            {
                "department_code": dept,
                "programme_code": prog,
                "semester_number": int(semester_number),
                "section_name": sec,
                "subject_code": subj,
                "attendance_date": attendance_date,
                "session_label": session_label,
            }
        ).to_list(length=300)
        rec_by_student = {str(r["student_id"]): r for r in existing_records}

        roster: List[Dict[str, Any]] = []
        for s in students:
            if actor_user["role"] == UserRole.PROFESSOR.value and not student_matches_assignments(s, assignments):
                continue
            sid = str(s["_id"])
            rec = rec_by_student.get(sid)
            roster.append(
                {
                    "student_id": sid,
                    "full_name": s.get("full_name", ""),
                    "enrollment_number": s.get("enrollment_number", ""),
                    "existing_record_id": str(rec["_id"]) if rec else None,
                    "existing_status": rec.get("status") if rec else None,
                }
            )
        return roster

    async def mark_attendance(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        professor: Optional[Dict[str, Any]],
        assignments: List[Dict[str, Any]],
        payload: AttendanceMarkSchema,
    ) -> Dict[str, Any]:
        dept = payload.department_code.strip().upper()
        prog = payload.programme_code.strip().upper()
        sec = payload.section_name.strip().upper()
        subj_code = payload.subject_code.strip().upper()
        subj_name = payload.subject_name.strip()
        session_label = payload.session_label.strip() or "Regular"

        if actor_user["role"] == UserRole.PROFESSOR.value:
            if not professor:
                raise ForbiddenException("Approved faculty profile required")
            _ensure_faculty_scope(assignments, department_code=dept, programme_code=prog, section_name=sec)
            faculty_id = professor["_id"]
            faculty_name = professor.get("full_name", actor_user.get("full_name", ""))
        else:
            faculty_id = actor_user["_id"]
            faculty_name = actor_user.get("full_name", "Administrator")

        now = utc_now()
        seen_students = set()
        student_docs: Dict[str, Dict[str, Any]] = {}

        for entry in payload.entries:
            if entry.student_id in seen_students:
                raise AppException(f"Duplicate student ID {entry.student_id} in attendance payload", status_code=400, code="DUPLICATE_PAYLOAD_STUDENT")
            seen_students.add(entry.student_id)
            soid = to_object_id(entry.student_id)
            if soid is None:
                raise AppException(f"Invalid student ID: {entry.student_id}", status_code=400, code="INVALID_STUDENT_ID")
            st = await db["students"].find_one({"_id": soid})
            if not st or st.get("approval_status") != AccountApprovalStatus.APPROVED.value:
                raise AppException(f"Student {entry.student_id} is not an approved student", status_code=400, code="STUDENT_NOT_APPROVED")
            if (
                st.get("department_code") != dept
                or st.get("programme_code") != prog
                or int(st.get("current_semester") or 0) != int(payload.semester_number)
                or st.get("section_name") != sec
            ):
                raise AppException(
                    f"Student {st.get('enrollment_number')} does not belong to {dept} {prog} Sem {payload.semester_number} Sec {sec}",
                    status_code=400,
                    code="STUDENT_CLASS_MISMATCH",
                )
            dup = await db["attendance"].find_one(
                {
                    "student_id": soid,
                    "subject_code": subj_code,
                    "attendance_date": payload.attendance_date,
                    "session_label": session_label,
                }
            )
            if dup:
                raise ConflictException(
                    f"Attendance already recorded for {st.get('enrollment_number')} in {subj_code} on {payload.attendance_date} ({session_label}). Use Update instead.",
                    code="DUPLICATE_ATTENDANCE",
                )
            student_docs[entry.student_id] = st

        inserted_records: List[Dict[str, Any]] = []
        for entry in payload.entries:
            st = student_docs[entry.student_id]
            doc = {
                "student_id": st["_id"],
                "student_name": st.get("full_name", ""),
                "enrollment_number": st.get("enrollment_number", ""),
                "faculty_id": faculty_id,
                "faculty_user_id": actor_user["_id"],
                "faculty_name": faculty_name,
                "department_code": dept,
                "programme_code": prog,
                "semester_number": int(payload.semester_number),
                "section_name": sec,
                "academic_session": payload.academic_session.strip(),
                "subject_code": subj_code,
                "subject_name": subj_name,
                "subject_id": f"{dept}:{prog}:S{payload.semester_number}:{subj_code}",
                "attendance_date": payload.attendance_date,
                "session_label": session_label,
                "status": entry.status,
                "audit_trail": [
                    {
                        "action": "marked",
                        "status": entry.status,
                        "actor_user_id": str(actor_user["_id"]),
                        "actor_role": actor_user["role"],
                        "reason": "Class attendance recorded",
                        "timestamp": now.isoformat(),
                    }
                ],
                "created_at": now,
                "updated_at": now,
            }
            res = await db["attendance"].insert_one(doc)
            doc["_id"] = res.inserted_id
            inserted_records.append(doc)

            if entry.status == "absent" and st.get("user_id"):
                await dispatch_notification(
                    db,
                    user_id=st["user_id"],
                    title=f"Absent Alert: {subj_code}",
                    message=f"Marked absent for {subj_name} ({subj_code}) on {payload.attendance_date} ({session_label}).",
                    category=NotificationCategory.ATTENDANCE,
                    related_entity_type="attendance",
                    related_entity_id=str(doc["_id"]),
                    event_key=f"att_abs_{st['_id']}_{subj_code}_{payload.attendance_date}_{session_label}",
                    send_email=False,
                )

        await log_audit_event(
            db,
            actor_user_id=str(actor_user["_id"]),
            actor_role=actor_user["role"],
            action="attendance_marked",
            resource_type="attendance",
            details={
                "subject_code": subj_code,
                "date": payload.attendance_date,
                "session_label": session_label,
                "count": len(inserted_records),
            },
        )
        return {"marked_count": len(inserted_records), "records": serialize_list(inserted_records)}

    async def update_attendance(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        assignments: List[Dict[str, Any]],
        record_id: str,
        payload: AttendanceUpdateSchema,
    ) -> Dict[str, Any]:
        oid = to_object_id(record_id)
        if oid is None:
            raise AppException("Invalid attendance record ID", status_code=400, code="INVALID_ATTENDANCE_ID")
        existing = await db["attendance"].find_one({"_id": oid})
        if not existing:
            raise NotFoundException("Attendance record not found")

        if actor_user["role"] == UserRole.PROFESSOR.value:
            _ensure_faculty_scope(
                assignments,
                department_code=existing["department_code"],
                programme_code=existing["programme_code"],
                section_name=existing["section_name"],
            )

        now = utc_now()
        old_status = existing.get("status")
        trail = list(existing.get("audit_trail") or [])
        trail.append(
            {
                "action": "updated",
                "from_status": old_status,
                "status": payload.status,
                "actor_user_id": str(actor_user["_id"]),
                "actor_role": actor_user["role"],
                "reason": payload.reason.strip(),
                "timestamp": now.isoformat(),
            }
        )
        await db["attendance"].update_one(
            {"_id": oid},
            {"$set": {"status": payload.status, "audit_trail": trail, "updated_at": now}},
        )
        updated = await db["attendance"].find_one({"_id": oid})

        await log_audit_event(
            db,
            actor_user_id=str(actor_user["_id"]),
            actor_role=actor_user["role"],
            action="attendance_updated",
            resource_type="attendance",
            resource_id=record_id,
            details={"from_status": old_status, "to_status": payload.status, "reason": payload.reason.strip()},
        )
        return serialize_doc(updated) or {}

    async def get_student_summary(
        self,
        db: Any,
        student: Dict[str, Any],
        *,
        semester_number: Optional[int] = None,
        subject_code: Optional[str] = None,
    ) -> Dict[str, Any]:
        query: Dict[str, Any] = {"student_id": student["_id"]}
        if semester_number is not None:
            query["semester_number"] = int(semester_number)
        if subject_code:
            query["subject_code"] = subject_code.strip().upper()

        records = await db["attendance"].find(query).sort("attendance_date", -1).to_list(length=2000)
        total = len(records)
        present = sum(1 for r in records if r.get("status") == "present")
        absent = total - present
        pct = round((present * 100.0) / total, 2) if total > 0 else 0.0

        by_subject: Dict[str, Dict[str, Any]] = {}
        for r in records:
            sc = r["subject_code"]
            if sc not in by_subject:
                by_subject[sc] = {
                    "subject_code": sc,
                    "subject_name": r.get("subject_name", sc),
                    "semester_number": r.get("semester_number"),
                    "total_classes": 0,
                    "attended_classes": 0,
                    "absent_classes": 0,
                    "percentage": 0.0,
                }
            by_subject[sc]["total_classes"] += 1
            if r.get("status") == "present":
                by_subject[sc]["attended_classes"] += 1
            else:
                by_subject[sc]["absent_classes"] += 1

        for subj in by_subject.values():
            tc = subj["total_classes"]
            subj["percentage"] = round((subj["attended_classes"] * 100.0) / tc, 2) if tc > 0 else 0.0

        return {
            "overall": {
                "total_classes": total,
                "attended_classes": present,
                "absent_classes": absent,
                "percentage": pct,
            },
            "subject_wise": sorted(by_subject.values(), key=lambda x: x["subject_code"]),
            "history": serialize_list(records),
        }

    async def get_admin_reports(
        self,
        db: Any,
        *,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        semester_number: Optional[int] = None,
        subject_code: Optional[str] = None,
        date_from: Optional[str] = None,
        date_to: Optional[str] = None,
    ) -> Dict[str, Any]:
        query: Dict[str, Any] = {}
        if department_code:
            query["department_code"] = department_code.strip().upper()
        if programme_code:
            query["programme_code"] = programme_code.strip().upper()
        if semester_number is not None:
            query["semester_number"] = int(semester_number)
        if subject_code:
            query["subject_code"] = subject_code.strip().upper()

        rows = await db["attendance"].find(query).sort("attendance_date", -1).to_list(length=5000)
        if date_from:
            rows = [r for r in rows if (r.get("attendance_date") or "") >= date_from.strip()]
        if date_to:
            rows = [r for r in rows if (r.get("attendance_date") or "") <= date_to.strip()]

        def _agg(group_fn) -> List[Dict[str, Any]]:
            buckets: Dict[str, Dict[str, Any]] = {}
            for r in rows:
                k, label = group_fn(r)
                if k not in buckets:
                    buckets[k] = {"key": k, "label": label, "total_classes": 0, "present": 0, "absent": 0, "percentage": 0.0}
                buckets[k]["total_classes"] += 1
                if r.get("status") == "present":
                    buckets[k]["present"] += 1
                else:
                    buckets[k]["absent"] += 1
            for b in buckets.values():
                t = b["total_classes"]
                b["percentage"] = round((b["present"] * 100.0) / t, 2) if t > 0 else 0.0
            return sorted(buckets.values(), key=lambda x: x["key"])

        total = len(rows)
        present = sum(1 for r in rows if r.get("status") == "present")
        return {
            "overall": {
                "total_records": total,
                "present": present,
                "absent": total - present,
                "percentage": round((present * 100.0) / total, 2) if total > 0 else 0.0,
            },
            "department_wise": _agg(lambda r: (r.get("department_code", "-"), r.get("department_code", "-"))),
            "semester_wise": _agg(lambda r: (f"Sem {r.get('semester_number', 0)}", f"Semester {r.get('semester_number', 0)}")),
            "subject_wise": _agg(lambda r: (r.get("subject_code", "-"), f"{r.get('subject_code', '-')} — {r.get('subject_name', '')}")),
        }


attendance_service = AttendanceService()
