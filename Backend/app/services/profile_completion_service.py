from typing import Any, Dict, List

from app.models.enums import DocumentType, VerificationStatus


def _map_doc_status(docs: List[Dict[str, Any]], doc_type: str) -> Dict[str, Any]:
    matched = [d for d in docs if d.get("document_type") == doc_type and d.get("is_active", True)]
    if not matched:
        return {"status": "Not Submitted", "remarks": None}
    # Use most recent document
    latest = sorted(matched, key=lambda d: str(d.get("created_at", "")), reverse=True)[0]
    v = (latest.get("verification_status") or "").lower()
    if v == VerificationStatus.APPROVED.value:
        return {"status": "Verified", "remarks": latest.get("verification_remarks")}
    if v == VerificationStatus.REJECTED.value:
        return {"status": "Rejected", "remarks": latest.get("verification_remarks")}
    if v == VerificationStatus.CORRECTION_REQUIRED.value:
        return {"status": "Rejected", "remarks": latest.get("verification_remarks")}
    return {"status": "Under Verification", "remarks": latest.get("verification_remarks")}


async def compute_profile_completion(db: Any, student: Dict[str, Any]) -> Dict[str, Any]:
    sid = student["_id"]
    docs = await db["documents"].find({"student_id": sid, "is_active": True}).to_list(length=200)
    sems = await db["semester_results"].find({"student_id": sid}).to_list(length=20)
    v_summary = student.get("verification_summary") or {}

    p_info = student.get("personal_info") or {}
    personal_complete = bool(
        p_info.get("father_name")
        and p_info.get("mother_name")
        and p_info.get("date_of_birth")
        and p_info.get("mobile_number")
        and p_info.get("permanent_address")
    )
    if v_summary.get("personal") == "approved":
        personal_status = "Verified"
    elif v_summary.get("personal") in ("rejected", "correction_required"):
        personal_status = "Rejected"
    elif personal_complete:
        personal_status = "Under Verification" if student.get("application_status") in ("professor_review_pending", "admin_review_pending", "submitted") else "Submitted"
    else:
        personal_status = "Not Submitted"

    tenth_ok = bool(student.get("tenth_info"))
    twelfth_ok = bool(student.get("twelfth_info"))
    is_phd = student.get("programme_level") == "PHD"
    academic_complete = bool(student.get("phd_profile")) if is_phd else (tenth_ok and twelfth_ok)
    if v_summary.get("academic") == "approved" or student.get("application_status") == "approved":
        academic_status = "Verified"
    elif v_summary.get("academic") in ("rejected", "correction_required"):
        academic_status = "Rejected"
    elif academic_complete:
        academic_status = "Under Verification" if student.get("application_status") in ("professor_review_pending", "admin_review_pending", "submitted") else "Submitted"
    else:
        academic_status = "Not Submitted"

    photo_st = _map_doc_status(docs, DocumentType.PROFILE_PHOTO.value)
    tenth_doc_st = _map_doc_status(docs, DocumentType.TENTH_MARKSHEET.value)
    twelfth_doc_st = _map_doc_status(docs, DocumentType.TWELFTH_MARKSHEET.value)
    adm_doc_st = _map_doc_status(docs, DocumentType.ADMISSION_DOCUMENT.value)
    other_doc_st = _map_doc_status(docs, DocumentType.OTHER.value)

    if is_phd:
        sem_status = "Verified" if student.get("phd_profile") and academic_status == "Verified" else ("Submitted" if student.get("phd_profile") else "Not Submitted")
    elif not sems:
        sem_status = "Not Submitted"
    elif any((s.get("verification_status") or "").lower() in ("rejected", "correction_required") for s in sems):
        sem_status = "Rejected"
    elif all((s.get("verification_status") or "").lower() == "approved" for s in sems):
        sem_status = "Verified"
    else:
        sem_status = "Under Verification"

    items = [
        {"key": "personal_info", "label": "Personal Information", "status": personal_status, "required": True, "remarks": None},
        {"key": "academic_info", "label": "Academic Information", "status": academic_status, "required": True, "remarks": None},
        {"key": "profile_photo", "label": "Profile Photograph", "status": photo_st["status"], "required": True, "remarks": photo_st["remarks"]},
        {"key": "tenth_marksheet", "label": "10th Marksheet", "status": tenth_doc_st["status"], "required": True, "remarks": tenth_doc_st["remarks"]},
        {"key": "twelfth_marksheet", "label": "12th Marksheet", "status": twelfth_doc_st["status"], "required": not is_phd, "remarks": twelfth_doc_st["remarks"]},
        {"key": "admission_document", "label": "Admission Documents", "status": adm_doc_st["status"], "required": True, "remarks": adm_doc_st["remarks"]},
        {"key": "semester_records", "label": "Semester Records", "status": sem_status, "required": not is_phd, "remarks": None},
        {"key": "other_documents", "label": "Other Documents", "status": other_doc_st["status"], "required": False, "remarks": other_doc_st["remarks"]},
    ]

    required_items = [i for i in items if i["required"]]
    completed_count = sum(1 for i in required_items if i["status"] in ("Submitted", "Under Verification", "Verified"))
    verified_count = sum(1 for i in required_items if i["status"] == "Verified")
    completion_pct = round((completed_count * 100.0) / len(required_items)) if required_items else 100
    verification_pct = round((verified_count * 100.0) / len(required_items)) if required_items else 100

    action_required: List[str] = []
    for item in items:
        if item["required"] and item["status"] == "Not Submitted":
            action_required.append(f"Submit or upload required {item['label']}.")
        elif item["status"] == "Rejected":
            rem = f" ({item['remarks']})" if item.get("remarks") else ""
            action_required.append(f"Fix and re-submit rejected {item['label']}{rem}.")

    return {
        "completion_percentage": completion_pct,
        "verification_percentage": verification_pct,
        "items": items,
        "action_required": action_required,
    }
