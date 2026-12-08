import secrets
from typing import Any, Dict, List, Optional

from fpdf import FPDF
from fpdf.enums import XPos, YPos

from app.core.exceptions import AppException, ConflictException, ForbiddenException, NotFoundException
from app.core.permissions import student_matches_assignments
from app.core.security import utc_now
from app.models.enums import ApplicationStatus, NotificationCategory, UserRole
from app.schemas.examinations_certs import (
    ExamApplicationVerifySchema,
    ExamFormSubmitSchema,
    ExamResultsPublishSchema,
    ExaminationCreateSchema,
    ExaminationUpdateSchema,
)
from app.services.audit_service import log_audit_event
from app.services.notification_service import dispatch_notification
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


def _pdf_safe(text: Any) -> str:
    return str(text or "").replace("\u2014", "-").replace("\u2013", "-").encode("latin1", "replace").decode("latin1")


class ExaminationService:
    async def evaluate_student_eligibility(
        self,
        db: Any,
        student: Dict[str, Any],
        exam: Dict[str, Any],
    ) -> Dict[str, Any]:
        reasons: List[str] = []

        if student.get("department_code") != exam.get("department_code"):
            reasons.append(f"Exam is restricted to department {exam.get('department_code')}.")
        if student.get("programme_code") != exam.get("programme_code"):
            reasons.append(f"Exam is restricted to programme {exam.get('programme_code')}.")
        if int(student.get("current_semester") or 0) != int(exam.get("semester_number") or 0):
            reasons.append(f"Exam is restricted to Semester {exam.get('semester_number')}.")

        rules = exam.get("eligibility_rules") or {}
        if rules.get("require_profile_approved") and student.get("application_status") != ApplicationStatus.APPROVED.value:
            reasons.append("Full academic profile must reach Admin Approved state before applying.")

        min_att = float(rules.get("min_attendance_pct") or 0.0)
        min_classes = int(rules.get("require_minimum_marked_classes") or 0)
        att_rows = await db["attendance"].find(
            {"student_id": student["_id"], "semester_number": int(exam.get("semester_number") or 1)}
        ).to_list(length=2000)
        total_cls = len(att_rows)
        present_cls = sum(1 for r in att_rows if r.get("status") == "present")
        att_pct = round((present_cls * 100.0) / total_cls, 2) if total_cls > 0 else 0.0

        if min_classes > 0 and total_cls < min_classes:
            reasons.append(f"Minimum {min_classes} marked attendance classes required (currently {total_cls}).")
        if min_att > 0 and (total_cls == 0 or att_pct < min_att):
            reasons.append(f"Attendance ({att_pct}%) is below minimum requirement of {min_att}%.")

        max_backs = int(rules.get("max_allowed_backlogs") if rules.get("max_allowed_backlogs") is not None else 20)
        sems = await db["semester_results"].find({"student_id": student["_id"]}).to_list(length=20)
        backlog_count = sum(1 for s in sems if s.get("result_status") in ("Back", "Fail"))
        if backlog_count > max_backs:
            reasons.append(f"Backlog/Fail records ({backlog_count}) exceed limit ({max_backs}).")

        deadline = exam.get("application_deadline") or ""
        today_str = utc_now().strftime("%Y-%m-%d")
        if deadline and today_str > deadline:
            reasons.append(f"Application deadline ({deadline}) has passed.")

        return {
            "eligible": len(reasons) == 0,
            "reasons": reasons,
            "attendance_pct": att_pct,
            "marked_classes": total_cls,
        }

    async def create_examination(
        self, db: Any, admin_user: Dict[str, Any], payload: ExaminationCreateSchema
    ) -> Dict[str, Any]:
        now = utc_now()
        doc: Dict[str, Any] = {
            "academic_session": payload.academic_session.strip(),
            "exam_session_name": payload.exam_session_name.strip(),
            "programme_code": payload.programme_code.strip().upper(),
            "department_code": payload.department_code.strip().upper(),
            "semester_number": int(payload.semester_number),
            "exam_type": payload.exam_type,
            "exam_centre": payload.exam_centre.strip(),
            "application_deadline": payload.application_deadline,
            "form_published": bool(payload.form_published),
            "admit_cards_published": bool(payload.admit_cards_published),
            "results_published": bool(payload.results_published),
            "eligibility_rules": payload.eligibility_rules.model_dump(),
            "schedules": [s.model_dump() for s in payload.schedules],
            "created_by_user_id": admin_user["_id"],
            "created_at": now,
            "updated_at": now,
        }
        res = await db["examinations"].insert_one(doc)
        doc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="examination_created",
            resource_type="examination",
            resource_id=str(doc["_id"]),
            details={"exam_session_name": doc["exam_session_name"], "programme_code": doc["programme_code"]},
        )
        if doc["form_published"]:
            await self._notify_exam_cohort(db, doc, "Examination Form Open", f"{doc['exam_session_name']} exam form is now open until {doc['application_deadline']}.")
        return serialize_doc(doc) or {}

    async def _notify_exam_cohort(self, db: Any, exam: Dict[str, Any], title: str, msg: str) -> None:
        students = await db["students"].find(
            {
                "department_code": exam["department_code"],
                "programme_code": exam["programme_code"],
                "current_semester": int(exam["semester_number"]),
                "approval_status": "APPROVED",
            }
        ).to_list(length=1000)
        for st in students:
            if st.get("user_id"):
                await dispatch_notification(
                    db,
                    user_id=st["user_id"],
                    title=title,
                    message=msg,
                    category=NotificationCategory.EXAMINATION,
                    related_entity_type="examination",
                    related_entity_id=str(exam["_id"]),
                    event_key=f"exam_{exam['_id']}_{title.lower().replace(' ', '_')}",
                    send_email=True,
                )

    async def update_examination(
        self, db: Any, admin_user: Dict[str, Any], exam_id: str, payload: ExaminationUpdateSchema
    ) -> Dict[str, Any]:
        oid = to_object_id(exam_id)
        existing = await db["examinations"].find_one({"_id": oid}) if oid else None
        if not existing:
            raise NotFoundException("Examination session not found")

        updates: Dict[str, Any] = {"updated_at": utc_now()}
        raw = payload.model_dump(exclude_none=True)
        for k, v in raw.items():
            updates[k] = v

        await db["examinations"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["examinations"].find_one({"_id": oid})
        assert updated is not None

        if updates.get("form_published") and not existing.get("form_published"):
            await self._notify_exam_cohort(
                db, updated, "Examination Form Published", f"Submit application for {updated['exam_session_name']} before {updated['application_deadline']}."
            )
        if updates.get("admit_cards_published") and not existing.get("admit_cards_published"):
            await self._notify_exam_cohort(
                db, updated, "Admit Cards Published", f"Admit cards for {updated['exam_session_name']} are now available for approved candidates."
            )

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="examination_updated",
            resource_type="examination",
            resource_id=exam_id,
        )
        return serialize_doc(updated) or {}

    async def list_examinations_for_student(self, db: Any, student: Dict[str, Any]) -> List[Dict[str, Any]]:
        exams = await db["examinations"].find({"form_published": True}).sort("created_at", -1).to_list(length=200)
        apps = await db["examination_applications"].find({"student_id": student["_id"]}).to_list(length=100)
        app_by_exam = {str(a["examination_id"]): a for a in apps}

        result: List[Dict[str, Any]] = []
        for ex in exams:
            if ex.get("programme_code") != student.get("programme_code") or int(ex.get("semester_number") or 0) != int(student.get("current_semester") or 0):
                continue
            elig = await self.evaluate_student_eligibility(db, student, ex)
            item = serialize_doc(ex) or {}
            item["eligibility"] = elig
            item["my_application"] = serialize_doc(app_by_exam.get(str(ex["_id"])))
            result.append(item)
        return result

    async def list_examinations_staff(
        self, db: Any, current_user: Dict[str, Any], assignments: List[Dict[str, Any]]
    ) -> List[Dict[str, Any]]:
        exams = await db["examinations"].find({}).sort("created_at", -1).to_list(length=300)
        if current_user["role"] == UserRole.PROFESSOR.value:
            allowed_depts = {a["department_code"] for a in assignments if a.get("is_active", True)}
            exams = [e for e in exams if e.get("department_code") in allowed_depts]
        return serialize_list(exams)

    async def submit_exam_form(
        self, db: Any, user: Dict[str, Any], student: Dict[str, Any], exam_id: str, payload: ExamFormSubmitSchema
    ) -> Dict[str, Any]:
        oid = to_object_id(exam_id)
        exam = await db["examinations"].find_one({"_id": oid}) if oid else None
        if not exam or not exam.get("form_published"):
            raise NotFoundException("Published examination form not found")

        elig = await self.evaluate_student_eligibility(db, student, exam)
        if not elig["eligible"]:
            raise ForbiddenException("; ".join(elig["reasons"]), code="EXAM_NOT_ELIGIBLE")

        if await db["examination_applications"].find_one({"examination_id": oid, "student_id": student["_id"]}):
            raise ConflictException("You have already submitted an application for this examination.", code="DUPLICATE_EXAM_APP")

        valid_doc_ids: List[str] = []
        for did in payload.supporting_doc_ids:
            d_oid = to_object_id(did)
            doc = await db["documents"].find_one({"_id": d_oid, "owner_user_id": user["_id"], "is_active": True}) if d_oid else None
            if not doc:
                raise AppException(f"Invalid supporting document ID: {did}", status_code=400, code="INVALID_SUPPORTING_DOC")
            valid_doc_ids.append(str(doc["_id"]))

        now = utc_now()
        app_doc = {
            "examination_id": oid,
            "student_id": student["_id"],
            "user_id": user["_id"],
            "student_name": student.get("full_name", ""),
            "enrollment_number": student.get("enrollment_number", ""),
            "department_code": student.get("department_code", ""),
            "programme_code": student.get("programme_code", ""),
            "semester_number": int(student.get("current_semester") or 1),
            "subjects_applied": [s.strip().upper() for s in payload.subjects_applied if s.strip()],
            "supporting_doc_ids": valid_doc_ids,
            "remarks": payload.remarks.strip(),
            "status": "Pending",
            "roll_number": None,
            "reviewer_remarks": None,
            "results": None,
            "result_published": False,
            "created_at": now,
            "updated_at": now,
        }
        res = await db["examination_applications"].insert_one(app_doc)
        app_doc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="student",
            action="exam_form_submitted",
            resource_type="examination_application",
            resource_id=str(app_doc["_id"]),
            details={"exam_id": exam_id, "subjects_count": len(app_doc["subjects_applied"])},
        )
        return serialize_doc(app_doc) or {}

    async def list_exam_applications(
        self,
        db: Any,
        current_user: Dict[str, Any],
        assignments: List[Dict[str, Any]],
        exam_id: str,
    ) -> List[Dict[str, Any]]:
        oid = to_object_id(exam_id)
        if not oid:
            raise AppException("Invalid exam ID", status_code=400)
        apps = await db["examination_applications"].find({"examination_id": oid}).sort("created_at", -1).to_list(length=1000)
        if current_user["role"] == UserRole.PROFESSOR.value:
            filtered = []
            for a in apps:
                st = await db["students"].find_one({"_id": a["student_id"]})
                if st and student_matches_assignments(st, assignments):
                    filtered.append(a)
            apps = filtered
        return serialize_list(apps)

    async def verify_exam_application(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        assignments: List[Dict[str, Any]],
        app_id: str,
        payload: ExamApplicationVerifySchema,
    ) -> Dict[str, Any]:
        oid = to_object_id(app_id)
        app_doc = await db["examination_applications"].find_one({"_id": oid}) if oid else None
        if not app_doc:
            raise NotFoundException("Examination application not found")

        student = await db["students"].find_one({"_id": app_doc["student_id"]})
        if actor_user["role"] == UserRole.PROFESSOR.value:
            if not student or not student_matches_assignments(student, assignments):
                raise ForbiddenException("Student exam application is outside your assigned faculty scope")

        roll_no = payload.roll_number.strip().upper() if payload.roll_number else app_doc.get("roll_number")
        if payload.decision == "Approved" and not roll_no:
            roll_no = f"EX-{utc_now().year}-{secrets.token_hex(3).upper()}"

        now = utc_now()
        await db["examination_applications"].update_one(
            {"_id": oid},
            {
                "$set": {
                    "status": payload.decision,
                    "roll_number": roll_no,
                    "reviewer_remarks": payload.remarks.strip(),
                    "verified_by_user_id": actor_user["_id"],
                    "updated_at": now,
                }
            },
        )
        updated = await db["examination_applications"].find_one({"_id": oid})
        if app_doc.get("user_id"):
            await dispatch_notification(
                db,
                user_id=app_doc["user_id"],
                title=f"Exam Form {payload.decision}",
                message=f"Your examination application status is {payload.decision}." + (f" Roll No: {roll_no}" if roll_no else ""),
                category=NotificationCategory.EXAMINATION,
                related_entity_type="examination_application",
                related_entity_id=app_id,
                event_key=f"exam_app_{app_id}_{payload.decision}",
                send_email=True,
            )
        await log_audit_event(
            db,
            actor_user_id=str(actor_user["_id"]),
            actor_role=actor_user["role"],
            action="exam_application_verified",
            resource_type="examination_application",
            resource_id=app_id,
            details={"decision": payload.decision, "roll_number": roll_no},
        )
        return serialize_doc(updated) or {}

    async def publish_exam_results(
        self, db: Any, admin_user: Dict[str, Any], exam_id: str, payload: ExamResultsPublishSchema
    ) -> Dict[str, Any]:
        oid = to_object_id(exam_id)
        exam = await db["examinations"].find_one({"_id": oid}) if oid else None
        if not exam:
            raise NotFoundException("Examination session not found")

        now = utc_now()
        updated_count = 0
        for row in payload.results:
            a_oid = to_object_id(row.get("application_id"))
            if a_oid:
                app_doc = await db["examination_applications"].find_one({"_id": a_oid, "examination_id": oid})
            elif row.get("student_id"):
                s_oid = to_object_id(row.get("student_id"))
                app_doc = await db["examination_applications"].find_one({"student_id": s_oid, "examination_id": oid}) if s_oid else None
                a_oid = app_doc["_id"] if app_doc else None
            else:
                app_doc = None
            if not app_doc or not a_oid:
                continue
            await db["examination_applications"].update_one(
                {"_id": a_oid},
                {
                    "$set": {
                        "results": {
                            "sgpa": row.get("sgpa"),
                            "cgpa": row.get("cgpa"),
                            "result_status": row.get("result_status"),
                            "subject_marks": row.get("subject_marks") or [],
                            "published_at": now.isoformat(),
                        },
                        "result_published": True,
                        "updated_at": now,
                    }
                },
            )
            updated_count += 1
            if app_doc.get("user_id"):
                await dispatch_notification(
                    db,
                    user_id=app_doc["user_id"],
                    title=f"Exam Result Published: {exam['exam_session_name']}",
                    message=f"Result Status: {row.get('result_status')} | SGPA: {row.get('sgpa')}",
                    category=NotificationCategory.EXAMINATION,
                    related_entity_type="examination_application",
                    related_entity_id=str(a_oid),
                    event_key=f"exam_res_{a_oid}",
                    send_email=True,
                )
        await db["examinations"].update_one({"_id": oid}, {"$set": {"results_published": True, "updated_at": now}})
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="exam_results_published",
            resource_type="examination",
            resource_id=exam_id,
            details={"published_count": updated_count},
        )
        return {"published_count": updated_count}

    async def generate_admit_card_pdf(
        self, db: Any, user: Dict[str, Any], student: Dict[str, Any], app_id: str
    ) -> bytes:
        oid = to_object_id(app_id)
        app_doc = await db["examination_applications"].find_one({"_id": oid, "student_id": student["_id"]}) if oid else None
        if not app_doc:
            raise NotFoundException("Examination application not found")
        if app_doc.get("status") != "Approved":
            raise ForbiddenException("Admit card is available only after your examination application is Approved.", code="ADMIT_CARD_NOT_APPROVED")

        exam = await db["examinations"].find_one({"_id": app_doc["examination_id"]})
        if not exam or not exam.get("admit_cards_published"):
            raise ForbiddenException("Admit cards have not been published yet for this examination session.", code="ADMIT_CARD_UNPUBLISHED")

        pdf = FPDF(orientation="P", unit="mm", format="A4")
        pdf.set_auto_page_break(auto=True, margin=12)
        pdf.add_page()

        pdf.set_fill_color(18, 59, 102)
        pdf.rect(10, 10, 190, 22, style="F")
        pdf.set_xy(14, 13)
        pdf.set_text_color(255, 255, 255)
        pdf.set_font("Helvetica", style="B", size=12)
        pdf.cell(182, 6, "MCAET OFFICIAL EXAMINATION ADMIT CARD", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_x(14)
        pdf.set_font("Helvetica", size=9)
        pdf.cell(182, 5, _pdf_safe(f"{exam['exam_session_name']} ({exam['academic_session']}) - {exam['exam_type']}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

        pdf.set_xy(10, 36)
        pdf.set_text_color(23, 43, 69)
        pdf.set_font("Helvetica", style="B", size=10)
        pdf.cell(190, 6, _pdf_safe(f"Examination Roll No: {app_doc.get('roll_number')}   |   Enrollment: {student.get('enrollment_number')}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_font("Helvetica", size=9.5)
        pdf.cell(190, 6, _pdf_safe(f"Candidate Name: {student.get('full_name')}   |   Programme: {student.get('programme_code')} (Sem {student.get('current_semester')})"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.cell(190, 6, _pdf_safe(f"Examination Centre: {exam.get('exam_centre')}"), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.ln(4)

        pdf.set_font("Helvetica", style="B", size=8.5)
        pdf.set_fill_color(235, 241, 248)
        cols = [28, 74, 28, 28, 32]
        hdrs = ["Code", "Subject", "Date", "Time", "Centre"]
        for i, h in enumerate(hdrs):
            pdf.cell(cols[i], 7, h, border=1, fill=True)
        pdf.ln()

        applied_set = set(app_doc.get("subjects_applied") or [])
        schedules = exam.get("schedules") or []
        pdf.set_font("Helvetica", size=8.5)
        for slot in schedules:
            if applied_set and slot["subject_code"] not in applied_set:
                continue
            vals = [
                _pdf_safe(slot["subject_code"])[:14],
                _pdf_safe(slot["subject_name"])[:38],
                _pdf_safe(slot["exam_date"]),
                _pdf_safe(f"{slot['start_time']}-{slot['end_time']}"),
                _pdf_safe(slot.get("exam_centre") or exam["exam_centre"])[:18],
            ]
            for i, v in enumerate(vals):
                pdf.cell(cols[i], 6.5, v, border=1)
            pdf.ln()

        raw = pdf.output()
        return bytes(raw) if isinstance(raw, (bytes, bytearray)) else raw.encode("latin1")


examination_service = ExaminationService()
