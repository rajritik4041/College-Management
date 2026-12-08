import secrets
from typing import Any, Dict, List, Optional

from app.core.exceptions import AppException, ForbiddenException, NotFoundException
from app.core.security import utc_now
from app.models.enums import DocumentType, NotificationCategory
from app.schemas.examinations_certs import CertificateRequestCreateSchema, CertificateReviewSchema
from app.services.audit_service import log_audit_event
from app.services.cloudinary_service import cloudinary_service
from app.services.notification_service import dispatch_notification, notify_admins
from app.utils.mongo import serialize_doc, serialize_list, to_object_id


class CertificateService:
    async def submit_request(
        self, db: Any, user: Dict[str, Any], student: Dict[str, Any], payload: CertificateRequestCreateSchema
    ) -> Dict[str, Any]:
        valid_docs: List[str] = []
        for did in payload.supporting_doc_ids:
            d_oid = to_object_id(did)
            doc = await db["documents"].find_one({"_id": d_oid, "owner_user_id": user["_id"], "is_active": True}) if d_oid else None
            if not doc:
                raise AppException(f"Invalid supporting document ID: {did}", status_code=400, code="INVALID_SUPPORTING_DOC")
            valid_docs.append(str(doc["_id"]))

        now = utc_now()
        app_no = f"MCAET-CERT-{secrets.token_hex(3).upper()}"
        req_doc = {
            "application_number": app_no,
            "student_id": student["_id"],
            "user_id": user["_id"],
            "student_name": student.get("full_name", ""),
            "enrollment_number": student.get("enrollment_number", ""),
            "department_code": student.get("department_code", ""),
            "programme_code": student.get("programme_code", ""),
            "current_semester": student.get("current_semester"),
            "certificate_type": payload.certificate_type,
            "purpose": payload.purpose.strip(),
            "additional_description": payload.additional_description.strip(),
            "supporting_doc_ids": valid_docs,
            "status": "Pending",
            "remarks": None,
            "rejection_reason": None,
            "processing_date": None,
            "issued_certificate_id": None,
            "history": [
                {
                    "status": "Pending",
                    "actor_user_id": str(user["_id"]),
                    "actor_role": "student",
                    "remarks": "Certificate request submitted",
                    "timestamp": now.isoformat(),
                }
            ],
            "created_at": now,
            "updated_at": now,
        }
        res = await db["certificate_requests"].insert_one(req_doc)
        req_doc["_id"] = res.inserted_id

        await notify_admins(
            db,
            title=f"New Certificate Request: {app_no}",
            message=f"{student['full_name']} ({student['enrollment_number']}) requested {payload.certificate_type}.",
            category=NotificationCategory.CERTIFICATE,
            related_entity_type="certificate_request",
            related_entity_id=str(req_doc["_id"]),
            event_key_prefix=f"cert_req_{app_no}",
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="student",
            action="certificate_request_submitted",
            resource_type="certificate_request",
            resource_id=str(req_doc["_id"]),
            details={"application_number": app_no, "certificate_type": payload.certificate_type},
        )
        return serialize_doc(req_doc) or {}

    async def list_my_requests(self, db: Any, student_id: Any) -> List[Dict[str, Any]]:
        rows = await db["certificate_requests"].find({"student_id": student_id}).sort("created_at", -1).to_list(length=200)
        return serialize_list(rows)

    async def list_admin_requests(
        self, db: Any, *, status_filter: Optional[str] = None, certificate_type: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        query: Dict[str, Any] = {}
        if status_filter:
            query["status"] = status_filter
        if certificate_type:
            query["certificate_type"] = certificate_type
        rows = await db["certificate_requests"].find(query).sort("created_at", -1).to_list(length=500)
        return serialize_list(rows)

    async def review_and_issue(
        self, db: Any, admin_user: Dict[str, Any], request_id: str, payload: CertificateReviewSchema
    ) -> Dict[str, Any]:
        oid = to_object_id(request_id)
        req = await db["certificate_requests"].find_one({"_id": oid}) if oid else None
        if not req:
            raise NotFoundException("Certificate request not found")

        now = utc_now()
        updates: Dict[str, Any] = {
            "status": payload.decision,
            "processing_date": now.isoformat(),
            "approved_by_user_id": admin_user["_id"],
            "updated_at": now,
        }
        if payload.decision == "Rejected":
            if not payload.remarks.strip():
                raise AppException("Rejection reason is required", status_code=400, code="REJECTION_REASON_REQUIRED")
            updates["rejection_reason"] = payload.remarks.strip()
        else:
            updates["remarks"] = payload.remarks.strip()

        issued_id = req.get("issued_certificate_id")
        if payload.decision == "Issued":
            if not payload.issued_certificate_doc_id:
                raise AppException(
                    "Official signed certificate file must be uploaded before marking a certificate Issued. Never generate an unauthorized seal.",
                    status_code=400,
                    code="OFFICIAL_CERTIFICATE_DOC_REQUIRED",
                )
            d_oid = to_object_id(payload.issued_certificate_doc_id)
            cert_doc = await db["documents"].find_one({"_id": d_oid, "is_active": True}) if d_oid else None
            if not cert_doc or cert_doc.get("owner_user_id") == req["user_id"]:
                raise ForbiddenException(
                    "Issued certificate file must be uploaded by authorized institutional staff, not the student.",
                    code="INVALID_OFFICIAL_CERT_UPLOAD",
                )
            existing_issued = await db["issued_certificates"].find_one({"certificate_request_id": req["_id"]})
            ref_no = payload.official_ref_no or f"REF-{req['application_number']}"
            issued_payload = {
                "certificate_request_id": req["_id"],
                "student_id": req["student_id"],
                "application_number": req["application_number"],
                "certificate_type": req["certificate_type"],
                "official_ref_no": ref_no,
                "document_id": cert_doc["_id"],
                "unique_file_id": cert_doc.get("unique_file_id"),
                "issued_by_user_id": admin_user["_id"],
                "issued_at": now,
            }
            if existing_issued:
                await db["issued_certificates"].update_one({"_id": existing_issued["_id"]}, {"$set": issued_payload})
                issued_id = str(existing_issued["_id"])
            else:
                i_res = await db["issued_certificates"].insert_one(issued_payload)
                issued_id = str(i_res.inserted_id)
            updates["issued_certificate_id"] = issued_id

        history = list(req.get("history") or [])
        history.append(
            {
                "status": payload.decision,
                "actor_user_id": str(admin_user["_id"]),
                "actor_role": "admin",
                "remarks": payload.remarks.strip(),
                "timestamp": now.isoformat(),
            }
        )
        updates["history"] = history

        await db["certificate_requests"].update_one({"_id": oid}, {"$set": updates})
        updated = await db["certificate_requests"].find_one({"_id": oid})

        await dispatch_notification(
            db,
            user_id=req["user_id"],
            title=f"Certificate {req['application_number']}: {payload.decision}",
            message=f"{req['certificate_type']} request is {payload.decision}. {payload.remarks.strip()}",
            category=NotificationCategory.CERTIFICATE,
            related_entity_type="certificate_request",
            related_entity_id=request_id,
            event_key=f"cert_rev_{req['application_number']}_{payload.decision}_{len(history)}",
            send_email=True,
        )
        await log_audit_event(
            db,
            actor_user_id=str(admin_user["_id"]),
            actor_role="admin",
            action=f"certificate_{payload.decision.lower()}",
            resource_type="certificate_request",
            resource_id=request_id,
            details={"application_number": req["application_number"], "issued_id": issued_id},
        )
        return serialize_doc(updated) or {}

    async def get_issued_download_url(self, db: Any, student: Dict[str, Any], request_id: str) -> Dict[str, Any]:
        oid = to_object_id(request_id)
        req = await db["certificate_requests"].find_one({"_id": oid, "student_id": student["_id"]}) if oid else None
        if not req:
            raise NotFoundException("Certificate request not found")
        issued = await db["issued_certificates"].find_one({"certificate_request_id": oid})
        if not issued:
            raise NotFoundException("Issued official certificate is not uploaded yet")
        doc = await db["documents"].find_one({"_id": issued["document_id"], "is_active": True})
        if not doc:
            raise NotFoundException("Issued certificate file missing")
        signed_url = cloudinary_service.generate_signed_access_url(doc, expires_in_seconds=300)
        return {
            "access_url": signed_url,
            "official_ref_no": issued.get("official_ref_no"),
            "filename": doc.get("original_filename"),
        }


certificate_service = CertificateService()
