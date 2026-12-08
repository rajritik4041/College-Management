from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ForbiddenException, NotFoundException
from app.core.permissions import student_matches_assignments
from app.core.security import utc_now
from app.models.enums import DocumentType, UserRole, VerificationStatus
from app.services.audit_service import log_audit_event
from app.services.cloudinary_service import cloudinary_service
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class DocumentService:
    async def upload_document(
        self,
        db: Any,
        *,
        user: Dict[str, Any],
        document_type: str,
        original_filename: str,
        content_type: str,
        data: bytes,
        replace_document_id: Optional[str] = None,
        document_title: Optional[str] = None,
        document_category: Optional[str] = None,
        document_description: Optional[str] = None,
        upload_date: Optional[str] = None,
    ) -> Dict[str, Any]:
        try:
            doc_type_enum = DocumentType(document_type)
        except ValueError:
            raise AppException(f"Invalid document type '{document_type}'", status_code=400, code="INVALID_DOCUMENT_TYPE")

        clean_title = (document_title or "").strip()
        clean_category = (document_category or "").strip()
        clean_desc = (document_description or "").strip()
        clean_date = (upload_date or "").strip() or utc_now().strftime("%Y-%m-%d")

        if doc_type_enum == DocumentType.OTHER and not clean_title:
            raise AppException(
                "Document Name / Title is required when uploading Other Institutional Document.",
                status_code=400,
                code="DOCUMENT_TITLE_REQUIRED",
            )

        detected_mime = cloudinary_service.validate_file(doc_type_enum.value, content_type, data)

        student = None
        professor = None
        if user["role"] == UserRole.STUDENT.value:
            student = await db["students"].find_one({"user_id": user["_id"]})
            if not student:
                raise ForbiddenException("Student profile not initialized")
        elif user["role"] == UserRole.PROFESSOR.value:
            professor = await db["professors"].find_one({"user_id": user["_id"]})

        upload_meta = await cloudinary_service.upload_authenticated_document(
            data=data,
            document_type=doc_type_enum.value,
            owner_user_id=str(user["_id"]),
            mime_type=detected_mime,
        )

        now = utc_now()
        doc_record = {
            "owner_user_id": user["_id"],
            "student_id": student["_id"] if student else None,
            "professor_id": professor["_id"] if professor else None,
            "document_type": doc_type_enum.value,
            "document_title": clean_title or doc_type_enum.value.replace("_", " ").title(),
            "document_category": clean_category or doc_type_enum.value,
            "document_description": clean_desc,
            "upload_date": clean_date,
            "original_filename": original_filename[:180],
            "mime_type": detected_mime,
            "file_size_bytes": len(data),
            **upload_meta,
            "verification_status": VerificationStatus.PENDING.value,
            "verification_remarks": None,
            "verified_by": None,
            "verified_at": None,
            "replaced_by_doc_id": None,
            "is_active": True,
            "created_at": now,
            "updated_at": now,
        }
        res = await db["documents"].insert_one(doc_record)
        new_doc_id = res.inserted_id

        if replace_document_id:
            old_oid = to_object_id(replace_document_id)
            if old_oid:
                old_doc = await db["documents"].find_one({"_id": old_oid, "owner_user_id": user["_id"]})
                if old_doc and old_doc.get("verification_status") != VerificationStatus.APPROVED.value:
                    await db["documents"].update_one(
                        {"_id": old_oid},
                        {"$set": {"is_active": False, "replaced_by_doc_id": new_doc_id, "updated_at": now}},
                    )

        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user["role"],
            action="document_uploaded",
            resource_type="document",
            resource_id=str(new_doc_id),
            details={"document_type": doc_type_enum.value, "size_bytes": len(data)},
        )
        return serialize_doc(await db["documents"].find_one({"_id": new_doc_id}))

    async def list_my_documents(self, db: Any, user: Dict[str, Any]) -> List[Dict[str, Any]]:
        docs = await db["documents"].find({"owner_user_id": user["_id"], "is_active": True}).sort("created_at", -1).to_list(length=100)
        return serialize_list(docs)

    async def get_authorized_access_url(self, db: Any, user: Dict[str, Any], document_id: str) -> Dict[str, Any]:
        doc_oid = to_object_id(document_id)
        if doc_oid is None:
            raise NotFoundException("Document not found")

        doc = await db["documents"].find_one({"_id": doc_oid})
        if not doc:
            raise NotFoundException("Document not found")

        role = user["role"]
        authorized = False
        if role == UserRole.ADMIN.value:
            authorized = True
        elif doc["owner_user_id"] == user["_id"]:
            authorized = True
        elif role == UserRole.PROFESSOR.value and doc.get("student_id"):
            prof = await db["professors"].find_one({"user_id": user["_id"]})
            if prof and prof.get("approval_status") == "approved":
                student = await db["students"].find_one({"_id": doc["student_id"]})
                assignments = await db["professor_assignments"].find(
                    {"professor_user_id": user["_id"], "is_active": True}
                ).to_list(length=100)
                if student and student_matches_assignments(student, assignments):
                    authorized = True

        if not authorized:
            await log_audit_event(
                db,
                actor_user_id=str(user["_id"]),
                actor_role=role,
                action="unauthorized_document_access_attempt",
                resource_type="document",
                resource_id=document_id,
                status="failure",
            )
            raise ForbiddenException("You are not authorized to access this document")

        signed_url = cloudinary_service.generate_signed_access_url(doc, expires_in_seconds=300)
        return {
            "document": serialize_doc(doc),
            "access_url": signed_url,
            "expires_in_seconds": 300,
        }


document_service = DocumentService()
