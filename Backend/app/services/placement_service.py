from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ConflictException, NotFoundException
from app.core.security import utc_now
from app.models.enums import AccountApprovalStatus, NotificationCategory
from app.schemas.placement_alumni_support import (
    PlacementApplicationStatusSchema,
    PlacementApplySchema,
    PlacementOpportunityCreateSchema,
    PlacementOpportunityUpdateSchema,
    PlacementProfileUpsertSchema,
)
from app.services.audit_service import log_audit_event
from app.services.cloudinary_service import cloudinary_service
from app.services.notification_service import dispatch_notification, notify_admins
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class PlacementService:
    async def _validate_resume_doc(self, db: Any, student_oid: Any, resume_doc_id: Optional[str]) -> Optional[Any]:
        if not resume_doc_id:
            return None
        doc_oid = to_object_id(resume_doc_id)
        doc = await db["documents"].find_one({"_id": doc_oid}) if doc_oid else None
        if not doc or doc.get("student_id") != student_oid:
            raise AppException("Referenced resume document was not found for this student", status_code=400, code="INVALID_RESUME_DOC")
        if doc.get("verification_status") == "rejected":
            raise AppException("Rejected documents cannot be attached as placement resume", status_code=400, code="REJECTED_RESUME_DOC")
        return doc_oid

    async def _get_student_latest_cgpa(self, db: Any, student_oid: Any) -> float:
        results = await db["semester_results"].find({"student_id": student_oid}).sort("semester_number", -1).to_list(20)
        for res in results:
            cgpa = res.get("cgpa")
            if cgpa is not None:
                try:
                    return float(cgpa)
                except (TypeError, ValueError):
                    pass
        return 0.0

    async def get_my_profile(self, db: Any, student: Dict[str, Any]) -> Dict[str, Any]:
        profile = await db["placement_profiles"].find_one({"student_id": student["_id"]})
        if not profile:
            return {
                "student_id": str(student["_id"]),
                "skills": [],
                "career_summary": "",
                "preferred_roles": [],
                "linkedin_url": None,
                "github_url": None,
                "portfolio_url": None,
                "resume_doc_id": None,
                "projects": [],
                "certifications": [],
            }
        data = serialize_doc(profile) or {}
        if profile.get("resume_doc_id"):
            doc = await db["documents"].find_one({"_id": profile["resume_doc_id"]})
            if doc:
                data["resume_document"] = {
                    "id": str(doc["_id"]),
                    "file_name": doc.get("original_filename") or doc.get("file_name"),
                    "document_type": doc.get("document_type"),
                    "status": doc.get("verification_status") or doc.get("status"),
                }
        return data

    async def upsert_my_profile(
        self, db: Any, user: Dict[str, Any], student: Dict[str, Any], payload: PlacementProfileUpsertSchema
    ) -> Dict[str, Any]:
        resume_oid = await self._validate_resume_doc(db, student["_id"], payload.resume_doc_id)
        now = utc_now()
        update_doc = {
            "student_id": student["_id"],
            "user_id": user["_id"],
            "skills": [s.strip() for s in payload.skills if s.strip()],
            "career_summary": (payload.career_summary or "").strip(),
            "preferred_roles": [r.strip() for r in payload.preferred_roles if r.strip()],
            "linkedin_url": payload.linkedin_url.strip() if payload.linkedin_url else None,
            "github_url": payload.github_url.strip() if payload.github_url else None,
            "portfolio_url": payload.portfolio_url.strip() if payload.portfolio_url else None,
            "resume_doc_id": resume_oid,
            "projects": [p.model_dump() for p in payload.projects],
            "certifications": [c.model_dump() for c in payload.certifications],
            "updated_at": now,
        }
        existing = await db["placement_profiles"].find_one({"student_id": student["_id"]})
        if existing:
            await db["placement_profiles"].update_one({"_id": existing["_id"]}, {"$set": update_doc})
        else:
            update_doc["created_at"] = now
            await db["placement_profiles"].insert_one(update_doc)
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user.get("role", "student"),
            action="placement_profile_updated",
            resource_type="placement_profile",
            resource_id=str(student["_id"]),
            details={"skills_count": len(update_doc["skills"]), "has_resume": bool(resume_oid)},
        )
        return await self.get_my_profile(db, student)

    async def create_opportunity(
        self, db: Any, admin_user: Dict[str, Any], payload: PlacementOpportunityCreateSchema
    ) -> Dict[str, Any]:
        now = utc_now()
        doc = {
            "title": payload.title.strip(),
            "company_name": payload.company_name.strip(),
            "opportunity_type": payload.opportunity_type,
            "description": payload.description.strip(),
            "location": payload.location.strip(),
            "stipend_or_ctc": payload.stipend_or_ctc.strip(),
            "eligible_departments": [d.strip().upper() for d in payload.eligible_departments if d.strip()],
            "eligible_programmes": [p.strip().upper() for p in payload.eligible_programmes if p.strip()],
            "eligible_semesters": sorted(set(payload.eligible_semesters)),
            "required_skills": [s.strip() for s in payload.required_skills if s.strip()],
            "min_cgpa": float(payload.min_cgpa),
            "deadline": payload.deadline.strip(),
            "status": payload.status,
            "created_by_user_id": admin_user["_id"],
            "created_at": now,
            "updated_at": now,
        }
        res = await db["placement_opportunities"].insert_one(doc)
        doc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="placement_opportunity_created",
            resource_type="placement_opportunity",
            resource_id=str(doc["_id"]),
            details={"company_name": doc["company_name"], "title": doc["title"]},
        )
        return serialize_doc(doc) or {}

    async def update_opportunity(
        self, db: Any, admin_user: Dict[str, Any], opp_id: str, payload: PlacementOpportunityUpdateSchema
    ) -> Dict[str, Any]:
        oid = to_object_id(opp_id)
        existing = await db["placement_opportunities"].find_one({"_id": oid}) if oid else None
        if not existing:
            raise NotFoundException("Placement opportunity not found")
        updates: Dict[str, Any] = {"updated_at": utc_now()}
        raw = payload.model_dump(exclude_none=True)
        if "eligible_departments" in raw:
            raw["eligible_departments"] = [d.strip().upper() for d in raw["eligible_departments"] if d.strip()]
        if "eligible_programmes" in raw:
            raw["eligible_programmes"] = [p.strip().upper() for p in raw["eligible_programmes"] if p.strip()]
        if "eligible_semesters" in raw:
            raw["eligible_semesters"] = sorted(set(raw["eligible_semesters"]))
        updates.update(raw)
        await db["placement_opportunities"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["placement_opportunities"].find_one({"_id": oid})
        return serialize_doc(updated) or {}

    def _check_student_eligibility(
        self, student: Dict[str, Any], cgpa: float, opp: Dict[str, Any]
    ) -> Dict[str, Any]:
        reasons: List[str] = []
        admission = student.get("admission_info") or {}
        dept = str(student.get("department_code") or admission.get("department_code") or "").upper()
        prog = str(student.get("programme_code") or admission.get("programme_code") or "").upper()
        sem = int(student.get("current_semester") or 0)

        if opp.get("status") != "Open":
            reasons.append(f"Opportunity status is {opp.get('status')}")
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        if opp.get("deadline") and opp["deadline"] < today:
            reasons.append(f"Application deadline ({opp['deadline']}) has passed")
        depts = opp.get("eligible_departments") or []
        if depts and dept not in depts:
            reasons.append(f"Department {dept or 'N/A'} not in eligible departments ({', '.join(depts)})")
        progs = opp.get("eligible_programmes") or []
        if progs and prog not in progs:
            reasons.append(f"Programme {prog or 'N/A'} not in eligible programmes ({', '.join(progs)})")
        sems = opp.get("eligible_semesters") or []
        if sems and sem not in sems:
            reasons.append(f"Current semester {sem} not in eligible semesters ({', '.join(map(str, sems))})")
        min_cgpa = float(opp.get("min_cgpa") or 0.0)
        if min_cgpa > 0.0 and cgpa < min_cgpa:
            reasons.append(f"Recorded CGPA {cgpa:.2f} is below required minimum {min_cgpa:.2f}")
        return {"eligible": len(reasons) == 0, "reasons": reasons}

    async def list_opportunities(
        self,
        db: Any,
        current_user: Dict[str, Any],
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        skill: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if current_user.get("role") != "admin":
            query["status"] = {"$ne": "Archived"}
        items = await db["placement_opportunities"].find(query).sort("created_at", -1).to_list(300)

        if department_code:
            d_up = department_code.strip().upper()
            items = [i for i in items if not i.get("eligible_departments") or d_up in i["eligible_departments"]]
        if programme_code:
            p_up = programme_code.strip().upper()
            items = [i for i in items if not i.get("eligible_programmes") or p_up in i["eligible_programmes"]]
        if skill:
            sk = skill.strip().lower()
            items = [i for i in items if any(sk in s.lower() for s in (i.get("required_skills") or []))]

        student = None
        cgpa = 0.0
        app_map: Dict[str, Dict[str, Any]] = {}
        if current_user.get("role") == "student":
            student = await db["students"].find_one({"user_id": current_user["_id"]})
            if student:
                cgpa = await self._get_student_latest_cgpa(db, student["_id"])
                my_apps = await db["placement_applications"].find({"student_id": student["_id"]}).to_list(200)
                app_map = {str(a["opportunity_id"]): a for a in my_apps}

        all_apps = await db["placement_applications"].find({}).to_list(2000)
        counts: Dict[str, int] = {}
        for a in all_apps:
            oid_str = str(a["opportunity_id"])
            counts[oid_str] = counts.get(oid_str, 0) + 1

        out: List[Dict[str, Any]] = []
        for opp in items:
            row = serialize_doc(opp) or {}
            oid_str = str(opp["_id"])
            row["application_count"] = counts.get(oid_str, 0)
            if student:
                elig = self._check_student_eligibility(student, cgpa, opp)
                row["eligible"] = elig["eligible"]
                row["eligibility_reasons"] = elig["reasons"]
                existing_app = app_map.get(oid_str)
                row["my_application_id"] = str(existing_app["_id"]) if existing_app else None
                row["my_application_status"] = existing_app.get("status") if existing_app else None
            out.append(row)
        return out

    async def apply_to_opportunity(
        self,
        db: Any,
        user: Dict[str, Any],
        student: Dict[str, Any],
        opp_id: str,
        payload: PlacementApplySchema,
    ) -> Dict[str, Any]:
        oid = to_object_id(opp_id)
        opp = await db["placement_opportunities"].find_one({"_id": oid}) if oid else None
        if not opp:
            raise NotFoundException("Placement opportunity not found")

        cgpa = await self._get_student_latest_cgpa(db, student["_id"])
        elig = self._check_student_eligibility(student, cgpa, opp)
        if not elig["eligible"]:
            raise AppException(
                "You do not meet the eligibility criteria for this opportunity: " + "; ".join(elig["reasons"]),
                status_code=403,
                code="PLACEMENT_NOT_ELIGIBLE",
            )

        duplicate = await db["placement_applications"].find_one({"opportunity_id": oid, "student_id": student["_id"]})
        if duplicate:
            raise ConflictException("You have already applied to this placement opportunity")

        profile = await db["placement_profiles"].find_one({"student_id": student["_id"]})
        chosen_resume_id = payload.resume_doc_id or (str(profile["resume_doc_id"]) if profile and profile.get("resume_doc_id") else None)
        resume_oid = await self._validate_resume_doc(db, student["_id"], chosen_resume_id)

        now = utc_now()
        doc = {
            "opportunity_id": oid,
            "student_id": student["_id"],
            "user_id": user["_id"],
            "cover_note": (payload.cover_note or "").strip(),
            "resume_doc_id": resume_oid,
            "cgpa_snapshot": cgpa,
            "status": "Applied",
            "status_history": [
                {
                    "status": "Applied",
                    "remarks": "Application submitted by student",
                    "updated_by_user_id": str(user["_id"]),
                    "updated_at": now.isoformat(),
                }
            ],
            "remarks": None,
            "interview_date": None,
            "created_at": now,
            "updated_at": now,
        }
        res = await db["placement_applications"].insert_one(doc)
        doc["_id"] = res.inserted_id

        await notify_admins(
            db,
            title="New Placement Application",
            message=f"{user.get('full_name')} applied for {opp.get('title')} at {opp.get('company_name')}.",
            category=NotificationCategory.PLACEMENT,
            related_entity_type="placement_application",
            related_entity_id=str(doc["_id"]),
            event_key_prefix=f"placement_apply:{doc['_id']}",
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="student",
            action="placement_application_submitted",
            resource_type="placement_application",
            resource_id=str(doc["_id"]),
            details={"opportunity_id": str(oid), "company": opp.get("company_name")},
        )
        return serialize_doc(doc) or {}

    async def list_my_applications(self, db: Any, student: Dict[str, Any]) -> List[Dict[str, Any]]:
        apps = await db["placement_applications"].find({"student_id": student["_id"]}).sort("created_at", -1).to_list(200)
        opp_ids = list({a["opportunity_id"] for a in apps if a.get("opportunity_id")})
        opps = await db["placement_opportunities"].find({"_id": {"$in": opp_ids}}).to_list(200) if opp_ids else []
        opp_map = {str(o["_id"]): o for o in opps}

        out: List[Dict[str, Any]] = []
        for a in apps:
            row = serialize_doc(a) or {}
            o = opp_map.get(str(a.get("opportunity_id")), {})
            row["opportunity_title"] = o.get("title")
            row["company_name"] = o.get("company_name")
            row["opportunity_type"] = o.get("opportunity_type")
            out.append(row)
        return out

    async def list_opportunity_applications(
        self, db: Any, admin_user: Dict[str, Any], opp_id: str
    ) -> List[Dict[str, Any]]:
        oid = to_object_id(opp_id)
        opp = await db["placement_opportunities"].find_one({"_id": oid}) if oid else None
        if not opp:
            raise NotFoundException("Placement opportunity not found")

        apps = await db["placement_applications"].find({"opportunity_id": oid}).sort("created_at", -1).to_list(500)
        student_ids = list({a["student_id"] for a in apps if a.get("student_id")})
        students = await db["students"].find({"_id": {"$in": student_ids}}).to_list(500) if student_ids else []
        profiles = await db["placement_profiles"].find({"student_id": {"$in": student_ids}}).to_list(500) if student_ids else []
        doc_ids = list({a["resume_doc_id"] for a in apps if a.get("resume_doc_id")})
        docs = await db["documents"].find({"_id": {"$in": doc_ids}}).to_list(500) if doc_ids else []

        s_map = {str(s["_id"]): s for s in students}
        p_map = {str(p["student_id"]): p for p in profiles}
        d_map = {str(d["_id"]): d for d in docs}

        out: List[Dict[str, Any]] = []
        for app in apps:
            row = serialize_doc(app) or {}
            st = s_map.get(str(app.get("student_id")), {})
            prof = p_map.get(str(app.get("student_id")), {})
            personal = st.get("personal_info") or {}
            admission = st.get("admission_info") or {}
            row["candidate_name"] = st.get("full_name") or personal.get("full_name")
            row["enrollment_number"] = st.get("enrollment_number") or admission.get("enrollment_number")
            row["department_code"] = st.get("department_code") or admission.get("department_code")
            row["programme_code"] = st.get("programme_code") or admission.get("programme_code")
            row["current_semester"] = st.get("current_semester")
            row["contact_email"] = personal.get("email") or st.get("email")
            row["contact_mobile"] = personal.get("mobile_number") or personal.get("mobile")
            row["skills"] = prof.get("skills", [])
            row["projects"] = prof.get("projects", [])
            row["certifications"] = prof.get("certifications", [])
            row["linkedin_url"] = prof.get("linkedin_url")
            resume_doc = d_map.get(str(app.get("resume_doc_id"))) if app.get("resume_doc_id") else None
            if resume_doc:
                signed_url = None
                try:
                    if resume_doc.get("cloudinary_public_id"):
                        signed_url = cloudinary_service.generate_signed_access_url(resume_doc, expires_in_seconds=180)
                except Exception:
                    signed_url = None
                row["resume"] = {
                    "doc_id": str(resume_doc["_id"]),
                    "file_name": resume_doc.get("original_filename") or resume_doc.get("file_name"),
                    "signed_url": signed_url,
                }
            out.append(row)

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="placement_applications_viewed",
            resource_type="placement_opportunity",
            resource_id=str(oid),
            details={"count": len(out)},
        )
        return out

    async def update_application_status(
        self, db: Any, admin_user: Dict[str, Any], app_id: str, payload: PlacementApplicationStatusSchema
    ) -> Dict[str, Any]:
        oid = to_object_id(app_id)
        app = await db["placement_applications"].find_one({"_id": oid}) if oid else None
        if not app:
            raise NotFoundException("Placement application not found")

        now = utc_now()
        history = list(app.get("status_history") or [])
        history.append(
            {
                "status": payload.status,
                "remarks": payload.remarks,
                "interview_date": payload.interview_date,
                "updated_by_user_id": str(admin_user["_id"]),
                "updated_at": now.isoformat(),
            }
        )
        updates = {
            "status": payload.status,
            "remarks": payload.remarks,
            "interview_date": payload.interview_date,
            "status_history": history,
            "updated_at": now,
        }
        await db["placement_applications"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["placement_applications"].find_one({"_id": oid})

        opp = await db["placement_opportunities"].find_one({"_id": app.get("opportunity_id")})
        opp_title = opp.get("title") if opp else "Placement Opportunity"
        company = opp.get("company_name") if opp else ""
        if app.get("user_id"):
            await dispatch_notification(
                db,
                user_id=app["user_id"],
                title=f"Placement Status: {payload.status}",
                message=f"Your application for {opp_title} ({company}) is now '{payload.status}'.",
                category=NotificationCategory.PLACEMENT,
                related_entity_type="placement_application",
                related_entity_id=str(oid),
                event_key=f"placement_status:{oid}:{payload.status}:{len(history)}",
            )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="placement_application_status_updated",
            resource_type="placement_application",
            resource_id=str(oid),
            details={"status": payload.status},
        )
        return serialize_doc(updated) or {}

    async def search_candidates(
        self,
        db: Any,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        semester_number: Optional[int] = None,
        skill: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        students = await db["students"].find({"approval_status": AccountApprovalStatus.APPROVED.value}).to_list(1000)
        profiles = await db["placement_profiles"].find({}).to_list(1000)
        p_map = {str(p["student_id"]): p for p in profiles}

        out: List[Dict[str, Any]] = []
        for s in students:
            admission = s.get("admission_info") or {}
            personal = s.get("personal_info") or {}
            prof = p_map.get(str(s["_id"]), {})
            dept = str(s.get("department_code") or admission.get("department_code") or "").upper()
            prog = str(s.get("programme_code") or admission.get("programme_code") or "").upper()
            sem = s.get("current_semester")
            skills_list = prof.get("skills") or []

            if department_code and dept != department_code.strip().upper():
                continue
            if programme_code and prog != programme_code.strip().upper():
                continue
            if semester_number is not None and int(sem or 0) != int(semester_number):
                continue
            if skill:
                sk = skill.strip().lower()
                if not any(sk in item.lower() for item in skills_list):
                    continue

            out.append(
                {
                    "student_id": str(s["_id"]),
                    "full_name": s.get("full_name") or personal.get("full_name"),
                    "enrollment_number": s.get("enrollment_number") or admission.get("enrollment_number"),
                    "department_code": dept,
                    "programme_code": prog,
                    "current_semester": sem,
                    "email": personal.get("email") or s.get("email"),
                    "mobile_number": personal.get("mobile_number") or personal.get("mobile"),
                    "skills": skills_list,
                    "has_resume": bool(prof.get("resume_doc_id")),
                    "resume_doc_id": str(prof["resume_doc_id"]) if prof.get("resume_doc_id") else None,
                    "projects_count": len(prof.get("projects") or []),
                    "certifications_count": len(prof.get("certifications") or []),
                }
            )
        return out

    async def get_placement_stats(self, db: Any) -> Dict[str, Any]:
        opps = await db["placement_opportunities"].find({}).to_list(500)
        apps = await db["placement_applications"].find({}).to_list(3000)
        status_counts: Dict[str, int] = {}
        for a in apps:
            st = a.get("status", "Applied")
            status_counts[st] = status_counts.get(st, 0) + 1
        companies = {o.get("company_name") for o in opps if o.get("company_name")}
        return {
            "total_opportunities": len(opps),
            "open_opportunities": sum(1 for o in opps if o.get("status") == "Open"),
            "participating_companies": len(companies),
            "total_applications": len(apps),
            "selected_count": status_counts.get("Selected", 0),
            "shortlisted_count": status_counts.get("Shortlisted", 0),
            "interview_scheduled_count": status_counts.get("Interview Scheduled", 0),
            "status_breakdown": status_counts,
        }


placement_service = PlacementService()
