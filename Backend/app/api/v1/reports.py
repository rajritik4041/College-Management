import csv
import io
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse

from app.core.permissions import require_admin
from app.database.mongodb import get_database
from app.services.audit_service import log_audit_event
from app.utils.mongo import serialize_list

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/students")
async def export_students_report(
    format: str = Query(default="json", pattern=r"^(json|csv)$"),
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    application_status: Optional[str] = Query(default=None),
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
):
    query: Dict[str, Any] = {}
    if department_code:
        query["department_code"] = department_code.strip().upper()
    if programme_code:
        query["programme_code"] = programme_code.strip().upper()
    if application_status:
        query["application_status"] = application_status

    students = await db["students"].find(query).sort("enrollment_number", 1).to_list(length=5000)
    await log_audit_event(
        db,
        actor_user_id=str(admin_user["_id"]),
        actor_role="admin",
        action="report_exported",
        resource_type="student_report",
        details={"format": format, "count": len(students)},
    )

    if format == "json":
        return {"success": True, "data": {"count": len(students), "rows": serialize_list(students)}}

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Enrollment Number",
            "Full Name",
            "Email",
            "Department",
            "Programme",
            "Admission Year",
            "Current Year",
            "Current Semester",
            "Section",
            "Application Status",
        ]
    )
    for s in students:
        writer.writerow(
            [
                s.get("enrollment_number", ""),
                s.get("full_name", ""),
                s.get("email", ""),
                s.get("department_code", ""),
                s.get("programme_code", ""),
                s.get("admission_year", ""),
                s.get("current_academic_year", ""),
                s.get("current_semester", ""),
                s.get("section_name", ""),
                s.get("application_status", ""),
            ]
        )

    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=mcaet_students_report.csv"},
    )
