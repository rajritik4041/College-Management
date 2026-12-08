from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ForbiddenException, NotFoundException
from app.core.security import utc_now
from app.models.enums import NotificationCategory, UserRole
from app.schemas.notices import NoticeCreateSchema, NoticeUpdateSchema
from app.services.audit_service import log_audit_event
from app.services.cloudinary_service import cloudinary_service
from app.services.notification_service import dispatch_notification
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


def _parse_iso_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    raw = value.strip()
    if not raw:
        return None
    if len(raw) == 10:
        raw = f"{raw}T00:00:00+00:00"
    elif raw.endswith("Z"):
        raw = raw[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except ValueError as exc:
        raise AppException(f"Invalid ISO date/datetime format: {value}", status_code=400, code="INVALID_DATETIME") from exc


def _normalize_target_fields(
    target_departments: List[str],
    target_programmes: List[str],
    target_semesters: List[int],
    target_sections: List[str],
) -> Dict[str, Any]:
    return {
        "target_departments": sorted({d.strip().upper() for d in target_departments if d and d.strip()}),
        "target_programmes": sorted({p.strip().upper() for p in target_programmes if p and p.strip()}),
        "target_semesters": sorted({int(s) for s in target_semesters if 1 <= int(s) <= 8}),
        "target_sections": sorted({s.strip().upper() for s in target_sections if s and s.strip()}),
    }


def _validate_faculty_scope(
    assignments: List[Dict[str, Any]],
    target_audience: str,
    target_departments: List[str],
    target_programmes: List[str],
    target_sections: List[str],
) -> None:
    if not assignments:
        raise ForbiddenException("Faculty must have active department/section assignments before posting notices.")
    if target_audience in ("all_students", "faculty"):
        raise ForbiddenException(
            "Faculty cannot broadcast portal-wide or faculty-wide notices. Choose a specific department, programme, semester, or section within your assigned scope.",
            code="NOTICE_SCOPE_FORBIDDEN",
        )
    if not target_departments:
        raise AppException(
            "Please select at least one assigned department for your notice.",
            status_code=400,
            code="MISSING_TARGET_DEPARTMENT",
        )

    for dept in target_departments:
        matching_dept = [a for a in assignments if a.get("is_active", True) and a["department_code"] == dept]
        if not matching_dept:
            raise ForbiddenException(f"Notice target department '{dept}' is outside your assigned scope.", code="NOTICE_SCOPE_FORBIDDEN")

        for prog in target_programmes:
            if not any(not a.get("programme_code") or a["programme_code"] == prog for a in matching_dept):
                raise ForbiddenException(
                    f"Notice target programme '{prog}' is outside your assigned scope.",
                    code="NOTICE_SCOPE_FORBIDDEN",
                )
        for sec in target_sections:
            if not any(not a.get("section_name") or a["section_name"] == sec for a in matching_dept):
                raise ForbiddenException(
                    f"Notice target section '{sec}' is outside your assigned scope.",
                    code="NOTICE_SCOPE_FORBIDDEN",
                )


async def _validate_attachment(db: Any, doc_id: Optional[str]) -> Optional[Dict[str, Any]]:
    if not doc_id:
        return None
    oid = to_object_id(doc_id)
    if oid is None:
        raise AppException("Invalid notice attachment document ID", status_code=400, code="INVALID_ATTACHMENT")
    doc = await db["documents"].find_one({"_id": oid, "is_active": True})
    if not doc:
        raise NotFoundException("Attachment document not found in vault")
    return doc


def _student_matches_notice(student: Dict[str, Any], notice: Dict[str, Any]) -> bool:
    audience = notice.get("target_audience", "all_students")
    if audience == "faculty":
        return False
    if audience == "all_students":
        return True

    depts = notice.get("target_departments") or []
    progs = notice.get("target_programmes") or []
    sems = notice.get("target_semesters") or []
    secs = notice.get("target_sections") or []

    if depts and student.get("department_code") not in depts:
        return False
    if progs and student.get("programme_code") not in progs:
        return False
    if sems and int(student.get("current_semester") or 0) not in sems:
        return False
    if secs and student.get("section_name") not in secs:
        return False
    return True


def _serialize_notice(notice: Dict[str, Any], now: datetime) -> Dict[str, Any]:
    data = serialize_doc(notice) or {}
    exp_dt = _parse_iso_dt(notice.get("expires_at"))
    pub_dt = _parse_iso_dt(notice.get("publish_at"))
    is_expired = bool(exp_dt and exp_dt < now)
    is_scheduled = bool(notice.get("is_published") and pub_dt and pub_dt > now)
    data["is_expired"] = is_expired
    data["is_scheduled"] = is_scheduled
    return data


class NoticeService:
    async def create_notice(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        payload: NoticeCreateSchema,
        *,
        assignments: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        targets = _normalize_target_fields(
            payload.target_departments,
            payload.target_programmes,
            payload.target_semesters,
            payload.target_sections,
        )
        if actor_user["role"] == UserRole.PROFESSOR.value:
            _validate_faculty_scope(
                assignments or [],
                payload.target_audience,
                targets["target_departments"],
                targets["target_programmes"],
                targets["target_sections"],
            )

        _parse_iso_dt(payload.publish_at)
        _parse_iso_dt(payload.expires_at)
        attachment = await _validate_attachment(db, payload.attachment_doc_id)

        now = utc_now()
        doc: Dict[str, Any] = {
            "title": payload.title.strip(),
            "content": payload.content.strip(),
            "category": payload.category,
            "target_audience": payload.target_audience,
            **targets,
            "is_pinned": bool(payload.is_pinned),
            "is_published": bool(payload.is_published),
            "publish_at": payload.publish_at,
            "expires_at": payload.expires_at,
            "attachment_doc_id": attachment["_id"] if attachment else None,
            "attachment_filename": attachment.get("original_filename") if attachment else None,
            "created_by_user_id": actor_user["_id"],
            "created_by_name": actor_user.get("full_name", ""),
            "created_by_role": actor_user["role"],
            "notified_at": None,
            "created_at": now,
            "updated_at": now,
        }
        res = await db["notices"].insert_one(doc)
        doc["_id"] = res.inserted_id

        await log_audit_event(
            db,
            actor_user_id=str(actor_user["_id"]),
            actor_role=actor_user["role"],
            action="notice_created",
            resource_type="notice",
            resource_id=str(doc["_id"]),
            details={"title": doc["title"], "target_audience": doc["target_audience"], "is_published": doc["is_published"]},
        )

        pub_dt = _parse_iso_dt(payload.publish_at)
        if doc["is_published"] and (not pub_dt or pub_dt <= now):
            await self._notify_notice_recipients(db, doc)

        return _serialize_notice(doc, now)

    async def _notify_notice_recipients(self, db: Any, notice: Dict[str, Any]) -> int:
        if notice.get("notified_at") is not None:
            return 0
        audience = notice.get("target_audience", "all_students")
        recipient_user_ids: List[Any] = []

        if audience == "faculty":
            profs = await db["professors"].find({"approval_status": "approved"}).to_list(length=500)
            recipient_user_ids = [p["user_id"] for p in profs if p.get("user_id")]
        else:
            students = await db["students"].find({"approval_status": "APPROVED"}).to_list(length=5000)
            for s in students:
                if _student_matches_notice(s, notice) and s.get("user_id"):
                    recipient_user_ids.append(s["user_id"])

        sent = 0
        event_key = f"notice_pub_{notice['_id']}"
        for uid in recipient_user_ids:
            ok = await dispatch_notification(
                db,
                user_id=uid,
                title=f"Notice: {notice['title']}",
                message=f"[{notice['category'].upper()}] {notice['content'][:220]}",
                category=NotificationCategory.NOTICE,
                related_entity_type="notice",
                related_entity_id=str(notice["_id"]),
                event_key=event_key,
                send_email=True,
                email_subtitle=f"Official Notice • {notice['category'].title()}",
            )
            if ok:
                sent += 1

        await db["notices"].update_one({"_id": notice["_id"]}, {"$set": {"notified_at": utc_now()}})
        notice["notified_at"] = utc_now()
        return sent

    async def update_notice(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        notice_id: str,
        payload: NoticeUpdateSchema,
        *,
        assignments: Optional[List[Dict[str, Any]]] = None,
    ) -> Dict[str, Any]:
        oid = to_object_id(notice_id)
        if oid is None:
            raise AppException("Invalid notice ID", status_code=400, code="INVALID_NOTICE_ID")
        existing = await db["notices"].find_one({"_id": oid})
        if not existing:
            raise NotFoundException("Notice not found")

        if actor_user["role"] == UserRole.PROFESSOR.value and existing.get("created_by_user_id") != actor_user["_id"]:
            raise ForbiddenException("Faculty can only edit notices they created.")

        updates: Dict[str, Any] = {"updated_at": utc_now()}
        raw_updates = payload.model_dump(exclude_none=True)
        for k, v in raw_updates.items():
            if k in ("publish_at", "expires_at"):
                _parse_iso_dt(v)
            if k == "attachment_doc_id":
                att = await _validate_attachment(db, v)
                updates["attachment_doc_id"] = att["_id"] if att else None
                updates["attachment_filename"] = att.get("original_filename") if att else None
            else:
                updates[k] = v

        target_audience = updates.get("target_audience", existing.get("target_audience", "all_students"))
        norm_targets = _normalize_target_fields(
            updates.get("target_departments", existing.get("target_departments", [])),
            updates.get("target_programmes", existing.get("target_programmes", [])),
            updates.get("target_semesters", existing.get("target_semesters", [])),
            updates.get("target_sections", existing.get("target_sections", [])),
        )
        updates.update(norm_targets)

        if actor_user["role"] == UserRole.PROFESSOR.value:
            _validate_faculty_scope(
                assignments or [],
                target_audience,
                norm_targets["target_departments"],
                norm_targets["target_programmes"],
                norm_targets["target_sections"],
            )

        await db["notices"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["notices"].find_one({"_id": oid})
        assert updated is not None

        pub_dt = _parse_iso_dt(updated.get("publish_at"))
        now = utc_now()
        if updated.get("is_published") and (not pub_dt or pub_dt <= now) and not updated.get("notified_at"):
            await self._notify_notice_recipients(db, updated)

        await log_audit_event(
            db,
            actor_user_id=str(actor_user["_id"]),
            actor_role=actor_user["role"],
            action="notice_updated",
            resource_type="notice",
            resource_id=notice_id,
        )
        return _serialize_notice(updated, now)

    async def publish_notice(
        self,
        db: Any,
        actor_user: Dict[str, Any],
        notice_id: str,
    ) -> Dict[str, Any]:
        oid = to_object_id(notice_id)
        if oid is None:
            raise AppException("Invalid notice ID", status_code=400, code="INVALID_NOTICE_ID")
        existing = await db["notices"].find_one({"_id": oid})
        if not existing:
            raise NotFoundException("Notice not found")
        if actor_user["role"] == UserRole.PROFESSOR.value and existing.get("created_by_user_id") != actor_user["_id"]:
            raise ForbiddenException("Faculty can only publish notices they created.")

        now = utc_now()
        await db["notices"].update_one(
            {"_id": oid},
            {"$set": {"is_published": True, "publish_at": now.isoformat(), "updated_at": now}},
        )
        updated = await db["notices"].find_one({"_id": oid})
        assert updated is not None
        await self._notify_notice_recipients(db, updated)
        await log_audit_event(
            db,
            actor_user_id=str(actor_user["_id"]),
            actor_role=actor_user["role"],
            action="notice_published",
            resource_type="notice",
            resource_id=notice_id,
        )
        return _serialize_notice(updated, now)

    async def delete_notice(self, db: Any, actor_user: Dict[str, Any], notice_id: str) -> None:
        oid = to_object_id(notice_id)
        if oid is None:
            raise AppException("Invalid notice ID", status_code=400, code="INVALID_NOTICE_ID")
        existing = await db["notices"].find_one({"_id": oid})
        if not existing:
            raise NotFoundException("Notice not found")
        if actor_user["role"] == UserRole.PROFESSOR.value and existing.get("created_by_user_id") != actor_user["_id"]:
            raise ForbiddenException("Faculty can only delete notices they created.")
        await db["notices"].delete_one({"_id": oid})
        await log_audit_event(
            db,
            actor_user_id=str(actor_user["_id"]),
            actor_role=actor_user["role"],
            action="notice_deleted",
            resource_type="notice",
            resource_id=notice_id,
        )

    async def list_notices_for_user(
        self,
        db: Any,
        current_user: Dict[str, Any],
        *,
        category: Optional[str] = None,
        section_group: Optional[str] = None,
        include_expired: bool = True,
        search: Optional[str] = None,
        page: int = 1,
        page_size: int = 40,
    ) -> Dict[str, Any]:
        now = utc_now()
        role = current_user["role"]
        all_docs = await db["notices"].find({}).sort([("is_pinned", -1), ("created_at", -1)]).to_list(length=500)

        student_doc = None
        if role == UserRole.STUDENT.value:
            student_doc = await db["students"].find_one({"user_id": current_user["_id"]})

        filtered: List[Dict[str, Any]] = []
        recent_cutoff = now - timedelta(days=14)

        for n in all_docs:
            pub_dt = _parse_iso_dt(n.get("publish_at"))
            exp_dt = _parse_iso_dt(n.get("expires_at"))
            is_active_pub = bool(n.get("is_published")) and (not pub_dt or pub_dt <= now)
            is_expired = bool(exp_dt and exp_dt < now)

            if role == UserRole.STUDENT.value:
                if not is_active_pub:
                    continue
                if not student_doc or not _student_matches_notice(student_doc, n):
                    continue
                if not include_expired and is_expired:
                    continue
            elif role == UserRole.PROFESSOR.value:
                created_by_me = n.get("created_by_user_id") == current_user["_id"]
                targeted_to_faculty = n.get("target_audience") == "faculty" and is_active_pub
                is_general_active = is_active_pub and n.get("target_audience") == "all_students"
                if not (created_by_me or targeted_to_faculty or is_general_active):
                    continue

            if category and n.get("category") != category:
                continue

            if search:
                q = search.strip().lower()
                if q not in (n.get("title") or "").lower() and q not in (n.get("content") or "").lower():
                    continue

            created_dt = n.get("created_at")
            if isinstance(created_dt, str):
                created_dt = _parse_iso_dt(created_dt) or now
            elif created_dt and created_dt.tzinfo is None:
                created_dt = created_dt.replace(tzinfo=timezone.utc)

            is_previous = is_expired or (created_dt is not None and created_dt < recent_cutoff and not n.get("is_pinned"))

            if section_group == "important" and not (n.get("is_pinned") or n.get("category") == "important"):
                continue
            elif section_group == "examination" and n.get("category") != "examination":
                continue
            elif section_group == "academic" and n.get("category") != "academic":
                continue
            elif section_group == "previous" and not is_previous:
                continue
            elif section_group == "latest" and is_expired:
                continue

            item = _serialize_notice(n, now)
            item["is_previous"] = is_previous
            filtered.append(item)

        total = len(filtered)
        skip = (max(1, page) - 1) * page_size
        return {
            "items": filtered[skip : skip + page_size],
            "total": total,
            "page": page,
            "page_size": page_size,
        }

    async def get_attachment_access_url(self, db: Any, current_user: Dict[str, Any], notice_id: str) -> Dict[str, Any]:
        oid = to_object_id(notice_id)
        if oid is None:
            raise AppException("Invalid notice ID", status_code=400, code="INVALID_NOTICE_ID")
        notice = await db["notices"].find_one({"_id": oid})
        if not notice or not notice.get("attachment_doc_id"):
            raise NotFoundException("Notice attachment not found")

        if current_user["role"] == UserRole.STUDENT.value:
            now = utc_now()
            pub_dt = _parse_iso_dt(notice.get("publish_at"))
            if not notice.get("is_published") or (pub_dt and pub_dt > now):
                raise ForbiddenException("Notice is not published yet")
            student_doc = await db["students"].find_one({"user_id": current_user["_id"]})
            if not student_doc or not _student_matches_notice(student_doc, notice):
                raise ForbiddenException("Notice is not targeted to your academic scope")

        doc = await db["documents"].find_one({"_id": notice["attachment_doc_id"], "is_active": True})
        if not doc:
            raise NotFoundException("Attachment file missing")
        signed_url = cloudinary_service.generate_signed_access_url(doc, expires_in_seconds=300)
        return {"access_url": signed_url, "expires_in_seconds": 300, "filename": doc.get("original_filename")}


notice_service = NoticeService()
