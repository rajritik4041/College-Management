from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ConflictException, NotFoundException
from app.core.security import utc_now
from app.models.enums import ProfessorApprovalStatus, UserRole
from app.schemas.curriculum_scholarships import (
    CurriculumUpsertSchema,
    FacultyAllocationCreateSchema,
    SubjectCreateSchema,
)
from app.services.audit_service import log_audit_event
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class CurriculumService:
    async def create_subject(self, db: Any, admin_user: Dict[str, Any], payload: SubjectCreateSchema) -> Dict[str, Any]:
        code = payload.subject_code.strip().upper()
        session = payload.academic_session.strip()
        prog = payload.programme_code.strip().upper()
        dept = payload.department_code.strip().upper()

        if await db["subjects"].find_one({"subject_code": code, "academic_session": session, "programme_code": prog}):
            raise ConflictException(f"Subject {code} already exists in {prog} for session {session}", code="DUPLICATE_SUBJECT")

        now = utc_now()
        doc = {
            "subject_code": code,
            "subject_name": payload.subject_name.strip(),
            "academic_session": session,
            "department_code": dept,
            "programme_code": prog,
            "semester_number": int(payload.semester_number),
            "credits": float(payload.credits),
            "subject_type": payload.subject_type,
            "syllabus": payload.syllabus.strip(),
            "is_elective": bool(payload.is_elective),
            "prerequisite_codes": [p.strip().upper() for p in payload.prerequisite_codes if p.strip()],
            "created_by_user_id": admin_user["_id"],
            "created_at": now,
            "updated_at": now,
        }
        res = await db["subjects"].insert_one(doc)
        doc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="subject_created",
            resource_type="subject",
            resource_id=str(doc["_id"]),
            details={"subject_code": code, "academic_session": session, "programme_code": prog},
        )
        return serialize_doc(doc) or {}

    async def list_subjects(
        self,
        db: Any,
        *,
        academic_session: Optional[str] = None,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        semester_number: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if academic_session:
            query["academic_session"] = academic_session.strip()
        if department_code:
            query["department_code"] = department_code.strip().upper()
        if programme_code:
            query["programme_code"] = programme_code.strip().upper()
        if semester_number is not None:
            query["semester_number"] = int(semester_number)
        rows = await db["subjects"].find(query).sort([("semester_number", 1), ("subject_code", 1)]).to_list(length=1000)
        return serialize_list(rows)

    async def upsert_curriculum_snapshot(
        self, db: Any, admin_user: Dict[str, Any], payload: CurriculumUpsertSchema
    ) -> Dict[str, Any]:
        session = payload.academic_session.strip()
        dept = payload.department_code.strip().upper()
        prog = payload.programme_code.strip().upper()
        sem = int(payload.semester_number)
        codes = [c.strip().upper() for c in payload.subject_codes if c.strip()]

        # Validate subjects exist for that exact academic session & programme (historical isolation!)
        subj_docs = await db["subjects"].find(
            {"academic_session": session, "programme_code": prog, "subject_code": {"$in": codes}}
        ).to_list(length=50)
        found_codes = {s["subject_code"] for s in subj_docs}
        missing = [c for c in codes if c not in found_codes]
        if missing:
            raise AppException(
                f"Subject code(s) {missing} not defined in session {session} for {prog}. Add session-specific subjects first without mutating older sessions.",
                status_code=400,
                code="SUBJECT_NOT_FOUND_IN_SESSION",
            )

        now = utc_now()
        total_credits = sum(float(s.get("credits") or 0) for s in subj_docs)
        await db["curriculum"].update_one(
            {
                "academic_session": session,
                "department_code": dept,
                "programme_code": prog,
                "semester_number": sem,
            },
            {
                "$set": {
                    "subject_codes": codes,
                    "total_credits": round(total_credits, 2),
                    "notes": payload.notes.strip(),
                    "updated_by_user_id": admin_user["_id"],
                    "updated_at": now,
                },
                "$setOnInsert": {"created_at": now},
            },
            upsert=True,
        )
        saved = await db["curriculum"].find_one(
            {"academic_session": session, "department_code": dept, "programme_code": prog, "semester_number": sem}
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="curriculum_upserted",
            resource_type="curriculum",
            resource_id=str(saved["_id"]) if saved else None,
            details={"academic_session": session, "programme_code": prog, "semester_number": sem},
        )
        return serialize_doc(saved) or {}

    async def list_curricula(
        self, db: Any, *, academic_session: Optional[str] = None, programme_code: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if academic_session:
            query["academic_session"] = academic_session.strip()
        if programme_code:
            query["programme_code"] = programme_code.strip().upper()
        rows = await db["curriculum"].find(query).sort([("academic_session", -1), ("semester_number", 1)]).to_list(length=500)
        return serialize_list(rows)

    async def allocate_faculty_subject(
        self, db: Any, admin_user: Dict[str, Any], payload: FacultyAllocationCreateSchema
    ) -> Dict[str, Any]:
        fac_oid = to_object_id(payload.faculty_id)
        subj_oid = to_object_id(payload.subject_id)
        prof = await db["professors"].find_one({"_id": fac_oid}) if fac_oid else None
        if not prof or prof.get("approval_status") != ProfessorApprovalStatus.APPROVED.value:
            raise AppException("Faculty account not found or not approved", status_code=400, code="FACULTY_NOT_APPROVED")
        subj = await db["subjects"].find_one({"_id": subj_oid}) if subj_oid else None
        if not subj:
            raise NotFoundException("Subject not found")

        sec = payload.section_name.strip().upper()
        session = payload.academic_session.strip()
        dept = payload.department_code.strip().upper()
        prog = payload.programme_code.strip().upper()

        if await db["faculty_subject_allocations"].find_one(
            {"faculty_id": fac_oid, "subject_id": subj_oid, "section_name": sec, "academic_session": session}
        ):
            raise ConflictException("Faculty already allocated to this subject and section for this session.")

        now = utc_now()
        alloc = {
            "faculty_id": fac_oid,
            "faculty_user_id": prof["user_id"],
            "faculty_name": prof.get("full_name", ""),
            "employee_id": prof.get("employee_id", ""),
            "subject_id": subj_oid,
            "subject_code": subj["subject_code"],
            "subject_name": subj["subject_name"],
            "department_code": dept,
            "programme_code": prog,
            "semester_number": int(payload.semester_number),
            "section_name": sec,
            "academic_session": session,
            "weekly_hours": float(payload.weekly_hours),
            "created_by_user_id": admin_user["_id"],
            "created_at": now,
        }
        res = await db["faculty_subject_allocations"].insert_one(alloc)
        alloc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="faculty_subject_allocated",
            resource_type="faculty_subject_allocation",
            resource_id=str(alloc["_id"]),
            details={"faculty": prof.get("employee_id"), "subject_code": subj["subject_code"], "weekly_hours": alloc["weekly_hours"]},
        )
        return serialize_doc(alloc) or {}

    async def get_faculty_workload(self, db: Any, academic_session: Optional[str] = None) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if academic_session:
            query["academic_session"] = academic_session.strip()
        allocs = await db["faculty_subject_allocations"].find(query).to_list(length=1000)
        by_fac: Dict[str, Dict[str, Any]] = {}
        for a in allocs:
            fid = str(a["faculty_id"])
            if fid not in by_fac:
                by_fac[fid] = {
                    "faculty_id": fid,
                    "faculty_name": a.get("faculty_name", ""),
                    "employee_id": a.get("employee_id", ""),
                    "total_weekly_hours": 0.0,
                    "allocations": [],
                }
            by_fac[fid]["total_weekly_hours"] = round(by_fac[fid]["total_weekly_hours"] + float(a.get("weekly_hours") or 0), 2)
            by_fac[fid]["allocations"].append(serialize_doc(a))
        return list(by_fac.values())

    async def get_my_curriculum(self, db: Any, current_user: Dict[str, Any]) -> Dict[str, Any]:
        if current_user["role"] == UserRole.PROFESSOR.value:
            prof = await db["professors"].find_one({"user_id": current_user["_id"]})
            if not prof:
                return {"subjects": [], "allocations": [], "total_weekly_hours": 0}
            allocs = await db["faculty_subject_allocations"].find({"faculty_id": prof["_id"]}).to_list(length=200)
            total_hrs = round(sum(float(a.get("weekly_hours") or 0) for a in allocs), 2)
            return {
                "role": "professor",
                "allocations": serialize_list(allocs),
                "total_weekly_hours": total_hrs,
            }

        student = await db["students"].find_one({"user_id": current_user["_id"]})
        if not student:
            return {"role": "student", "subjects": [], "curriculum": None}

        sess = student.get("academic_session") or "2026-27"
        prog = student.get("programme_code")
        sem = int(student.get("current_semester") or 1)
        subjects = await db["subjects"].find(
            {"programme_code": prog, "semester_number": sem, "academic_session": sess}
        ).sort("subject_code", 1).to_list(length=50)
        curr = await db["curriculum"].find_one(
            {"programme_code": prog, "semester_number": sem, "academic_session": sess}
        )
        return {
            "role": "student",
            "academic_session": sess,
            "programme_code": prog,
            "semester_number": sem,
            "subjects": serialize_list(subjects),
            "curriculum": serialize_doc(curr),
        }


curriculum_service = CurriculumService()
