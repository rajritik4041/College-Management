import hashlib
import json
import secrets
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional

from bson import ObjectId

from app.core.config import get_settings
from app.core.exceptions import AppException, NotFoundException
from app.core.security import utc_now
from app.schemas.placement_alumni_support import BackupRestoreSchema, SavedReportFilterCreateSchema
from app.services.audit_service import log_audit_event
from app.utils.mongo import serialize_doc, serialize_list, to_object_id

PRIVATE_BACKUP_DIR = Path(__file__).resolve().parents[2] / ".private_backups"

BACKUP_COLLECTIONS: List[str] = [
    "users",
    "students",
    "professors",
    "academic_config",
    "system_settings",
    "semester_results",
    "documents",
    "notices",
    "notifications",
    "academic_calendar",
    "timetables",
    "attendance",
    "helpdesk_tickets",
    "examinations",
    "examination_applications",
    "certificate_requests",
    "issued_certificates",
    "subjects",
    "curriculum",
    "faculty_subject_allocations",
    "scholarships",
    "scholarship_applications",
    "placement_profiles",
    "placement_opportunities",
    "placement_applications",
    "alumni",
    "alumni_events",
    "feedback",
    "grievance_tickets",
    "saved_report_filters",
]


def _encode_mongo_value(val: Any) -> Any:
    if isinstance(val, ObjectId):
        return {"__oid__": str(val)}
    if isinstance(val, datetime):
        return {"__dt__": val.isoformat()}
    if isinstance(val, list):
        return [_encode_mongo_value(v) for v in val]
    if isinstance(val, dict):
        return {k: _encode_mongo_value(v) for k, v in val.items()}
    return val


def _decode_mongo_value(val: Any) -> Any:
    if isinstance(val, list):
        return [_decode_mongo_value(v) for v in val]
    if isinstance(val, dict):
        if set(val.keys()) == {"__oid__"}:
            return ObjectId(val["__oid__"])
        if set(val.keys()) == {"__dt__"}:
            return datetime.fromisoformat(val["__dt__"])
        return {k: _decode_mongo_value(v) for k, v in val.items()}
    return val


class GlobalSearchBackupService:
    async def global_search(
        self,
        db: Any,
        q: Optional[str] = None,
        department_code: Optional[str] = None,
        programme_code: Optional[str] = None,
        academic_session: Optional[str] = None,
        semester_number: Optional[int] = None,
        role_filter: str = "all",
    ) -> Dict[str, Any]:
        needle = (q or "").strip().lower()
        dept_filter = department_code.strip().upper() if department_code else None
        prog_filter = programme_code.strip().upper() if programme_code else None
        sess_filter = academic_session.strip().lower() if academic_session else None

        students_out: List[Dict[str, Any]] = []
        faculty_out: List[Dict[str, Any]] = []

        if role_filter in {"all", "student"}:
            students = await db["students"].find({}).to_list(1500)
            for s in students:
                personal = s.get("personal_info") or {}
                admission = s.get("admission_info") or {}
                name = str(s.get("full_name") or personal.get("full_name") or "")
                enr = str(s.get("enrollment_number") or admission.get("enrollment_number") or "")
                dept = str(s.get("department_code") or admission.get("department_code") or "").upper()
                prog = str(s.get("programme_code") or admission.get("programme_code") or "").upper()
                sess = str(s.get("academic_session") or s.get("admission_year") or "")
                sem = s.get("current_semester")

                if dept_filter and dept != dept_filter:
                    continue
                if prog_filter and prog != prog_filter:
                    continue
                if sess_filter and sess_filter not in sess.lower():
                    continue
                if semester_number is not None and int(sem or 0) != int(semester_number):
                    continue
                if needle:
                    hay = " ".join([name, enr, dept, prog, sess, str(personal.get("email") or s.get("email") or "")]).lower()
                    if needle not in hay:
                        continue

                students_out.append(
                    {
                        "id": str(s["_id"]),
                        "role": "student",
                        "full_name": name,
                        "enrollment_number": enr,
                        "department_code": dept,
                        "programme_code": prog,
                        "academic_session": sess,
                        "semester_number": sem,
                        "application_status": s.get("application_status"),
                    }
                )

        if role_filter in {"all", "professor"}:
            professors = await db["professors"].find({}).to_list(1000)
            for p in professors:
                name = str(p.get("full_name") or "")
                emp_id = str(p.get("employee_id") or "")
                dept = str(p.get("department_code") or p.get("department") or "").upper()
                email = str(p.get("official_email") or p.get("email") or "")
                if dept_filter and dept != dept_filter:
                    continue
                if needle:
                    hay = " ".join([name, emp_id, dept, email, str(p.get("designation") or "")]).lower()
                    if needle not in hay:
                        continue
                faculty_out.append(
                    {
                        "id": str(p["_id"]),
                        "role": "professor",
                        "full_name": name,
                        "employee_id": emp_id,
                        "department_code": dept,
                        "designation": p.get("designation"),
                        "approval_status": p.get("approval_status"),
                    }
                )

        return {
            "students": students_out[:100],
            "faculty": faculty_out[:100],
            "total_students": len(students_out),
            "total_faculty": len(faculty_out),
        }

    async def list_saved_filters(self, db: Any, user: Dict[str, Any]) -> List[Dict[str, Any]]:
        docs = await db["saved_report_filters"].find({"user_id": user["_id"]}).sort("created_at", -1).to_list(100)
        return serialize_list(docs)

    async def create_saved_filter(
        self, db: Any, user: Dict[str, Any], payload: SavedReportFilterCreateSchema
    ) -> Dict[str, Any]:
        now = utc_now()
        doc = {
            "user_id": user["_id"],
            "name": payload.name.strip(),
            "report_scope": payload.report_scope,
            "filters": payload.filters,
            "created_at": now,
        }
        res = await db["saved_report_filters"].insert_one(doc)
        doc["_id"] = res.inserted_id
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user.get("role", "admin"),
            action="saved_report_filter_created",
            resource_type="saved_report_filter",
            resource_id=str(doc["_id"]),
            details={"name": doc["name"], "scope": doc["report_scope"]},
        )
        return serialize_doc(doc) or {}

    async def delete_saved_filter(self, db: Any, user: Dict[str, Any], filter_id: str) -> Dict[str, Any]:
        oid = to_object_id(filter_id)
        doc = await db["saved_report_filters"].find_one({"_id": oid}) if oid else None
        if not doc:
            raise NotFoundException("Saved report filter not found")
        if doc.get("user_id") != user["_id"] and user.get("role") != "admin":
            raise AppException("Not authorized to delete this saved filter", status_code=403, code="FORBIDDEN")
        await db["saved_report_filters"].delete_one({"_id": oid})
        return {"deleted": True, "id": str(oid)}

    async def get_health_metrics(self, db: Any) -> Dict[str, Any]:
        start = time.perf_counter()
        db_ok = True
        try:
            await db["system_settings"].find_one({})
        except Exception:
            db_ok = False
        db_latency_ms = round((time.perf_counter() - start) * 1000, 2)

        counts: Dict[str, int] = {}
        for cname in [
            "users",
            "students",
            "professors",
            "documents",
            "examinations",
            "certificate_requests",
            "scholarships",
            "placement_opportunities",
            "placement_applications",
            "alumni",
            "grievance_tickets",
            "audit_logs",
            "backup_logs",
        ]:
            counts[cname] = len(await db[cname].find({}).to_list(10000))

        recent_audits = await db["audit_logs"].find({}).sort("created_at", -1).to_list(30)
        recent_errors = [
            serialize_doc(a)
            for a in recent_audits
            if any(word in str(a.get("action", "")).lower() for word in ("fail", "error", "rejected", "blocked"))
        ][:10]

        latest_backups = await db["backup_logs"].find({}).sort("created_at", -1).to_list(1)
        latest_backup = serialize_doc(latest_backups[0]) if latest_backups else None

        cfg = get_settings()
        return {
            "database_connected": db_ok,
            "database_latency_ms": db_latency_ms,
            "collection_counts": counts,
            "integrations": {
                "cloudinary_configured": bool(cfg.cloudinary_configured),
                "resend_email_configured": bool(cfg.resend_configured),
            },
            "latest_backup": latest_backup,
            "recent_error_or_security_events": recent_errors,
            "checked_at": utc_now().isoformat(),
        }

    async def create_backup(self, db: Any, admin_user: Dict[str, Any]) -> Dict[str, Any]:
        PRIVATE_BACKUP_DIR.mkdir(parents=True, exist_ok=True)
        backup_code = f"mcaet_backup_{utc_now().strftime('%Y%m%d_%H%M%S')}_{secrets.token_hex(3)}"
        filename = f"{backup_code}.json"
        target_path = PRIVATE_BACKUP_DIR / filename

        snapshot: Dict[str, List[Dict[str, Any]]] = {}
        counts: Dict[str, int] = {}
        for cname in BACKUP_COLLECTIONS:
            raw_docs = await db[cname].find({}).to_list(50000)
            snapshot[cname] = [_encode_mongo_value(d) for d in raw_docs]
            counts[cname] = len(raw_docs)

        payload_obj = {
            "backup_version": "1.0",
            "generated_at": utc_now().isoformat(),
            "generated_by_user_id": str(admin_user["_id"]),
            "collections": snapshot,
        }
        raw_bytes = json.dumps(payload_obj, separators=(",", ":"), sort_keys=True).encode("utf-8")
        sha256_checksum = hashlib.sha256(raw_bytes).hexdigest()
        target_path.write_bytes(raw_bytes)

        now = utc_now()
        log_doc = {
            "backup_code": backup_code,
            "filename": filename,
            "file_size_bytes": len(raw_bytes),
            "sha256_checksum": sha256_checksum,
            "collections_included": list(BACKUP_COLLECTIONS),
            "document_counts": counts,
            "created_by_user_id": admin_user["_id"],
            "restore_count": 0,
            "last_restored_at": None,
            "created_at": now,
        }
        res = await db["backup_logs"].insert_one(log_doc)
        log_doc["_id"] = res.inserted_id

        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="database_backup_created",
            resource_type="backup_log",
            resource_id=str(log_doc["_id"]),
            details={"filename": filename, "sha256_checksum": sha256_checksum, "size_bytes": len(raw_bytes)},
        )
        return serialize_doc(log_doc) or {}

    async def list_backups(self, db: Any) -> List[Dict[str, Any]]:
        docs = await db["backup_logs"].find({}).sort("created_at", -1).to_list(100)
        out = serialize_list(docs)
        for item in out:
            p = PRIVATE_BACKUP_DIR / Path(str(item.get("filename", ""))).name
            item["file_present_on_disk"] = p.exists()
        return out

    async def get_backup_file_path(self, db: Any, admin_user: Dict[str, Any], backup_id: str) -> Path:
        oid = to_object_id(backup_id)
        doc = await db["backup_logs"].find_one({"_id": oid}) if oid else None
        if not doc:
            raise NotFoundException("Backup record not found")
        safe_name = Path(str(doc["filename"])).name
        file_path = PRIVATE_BACKUP_DIR / safe_name
        if not file_path.exists():
            raise NotFoundException("Backup archive file is missing on server storage")
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="database_backup_downloaded",
            resource_type="backup_log",
            resource_id=str(oid),
            details={"filename": safe_name},
        )
        return file_path

    async def restore_backup(
        self, db: Any, admin_user: Dict[str, Any], backup_id: str, payload: BackupRestoreSchema
    ) -> Dict[str, Any]:
        if not payload.confirm_restore:
            raise AppException("confirm_restore must be true to restore database collections", status_code=400, code="CONFIRM_REQUIRED")
        oid = to_object_id(backup_id)
        doc = await db["backup_logs"].find_one({"_id": oid}) if oid else None
        if not doc:
            raise NotFoundException("Backup record not found")

        safe_name = Path(str(doc["filename"])).name
        file_path = PRIVATE_BACKUP_DIR / safe_name
        if not file_path.exists():
            raise NotFoundException("Backup archive file is missing on server storage")

        raw_bytes = file_path.read_bytes()
        computed_sha = hashlib.sha256(raw_bytes).hexdigest()
        if computed_sha != doc.get("sha256_checksum"):
            raise AppException(
                "Backup checksum verification failed; archive integrity cannot be guaranteed",
                status_code=400,
                code="CHECKSUM_MISMATCH",
            )

        parsed = json.loads(raw_bytes.decode("utf-8"))
        collections_data: Dict[str, List[Dict[str, Any]]] = parsed.get("collections") or {}
        allowed_set = set(BACKUP_COLLECTIONS)
        targets = [c for c in (payload.collections or list(collections_data.keys())) if c in allowed_set]

        restored_counts: Dict[str, int] = {}
        for cname in targets:
            encoded_docs = collections_data.get(cname) or []
            decoded_docs = [_decode_mongo_value(item) for item in encoded_docs]
            await db[cname].delete_many({})
            for item in decoded_docs:
                await db[cname].insert_one(item)
            restored_counts[cname] = len(decoded_docs)

        now = utc_now()
        await db["backup_logs"].update_one(
            {"_id": oid},
            {"$set": {"last_restored_at": now}, "$inc": {"restore_count": 1}},
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action="database_backup_restored",
            resource_type="backup_log",
            resource_id=str(oid),
            details={"restored_collections": targets, "restored_counts": restored_counts},
        )
        return {
            "restored": True,
            "backup_id": str(oid),
            "sha256_verified": True,
            "restored_counts": restored_counts,
        }


global_search_backup_service = GlobalSearchBackupService()
