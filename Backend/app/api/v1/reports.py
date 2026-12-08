import csv
import io
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response, StreamingResponse

from app.core.exceptions import ForbiddenException, NotFoundException
from app.core.permissions import (
    require_active_student,
    require_admin,
    require_approved_professor,
    require_roles,
    student_matches_assignments,
)
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.admin import StudentExportRequestSchema
from app.services.academic_report_service import academic_report_service
from app.services.audit_service import log_audit_event
from app.services.export_service import EXPORT_COLUMN_LABELS, export_service
from app.utils.mongo import serialize_list, to_object_id

router = APIRouter(prefix="/reports", tags=["Reports"])


@router.get("/students/fields")
async def get_export_fields(_: Dict[str, Any] = Depends(require_admin)) -> Dict[str, Any]:
    return {
        "success": True,
        "data": [{"key": k, "label": v} for k, v in EXPORT_COLUMN_LABELS.items()],
    }


@router.post("/students/export")
async def export_students_custom(
    payload: StudentExportRequestSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
):
    is_file = payload.format in ("csv", "xlsx", "pdf")
    fields, rows, total = await export_service.query_students_for_export(
        db,
        department_code=payload.department_code,
        programme_code=payload.programme_code,
        admission_year=payload.admission_year,
        current_semester=payload.current_semester,
        section_name=payload.section_name,
        academic_session=payload.academic_session,
        student_status=payload.student_status,
        result_status=payload.result_status,
        study_year=payload.study_year,
        manual_year_override=payload.manual_year_override,
        fields=payload.fields,
        page=1 if is_file else payload.page,
        page_size=5000 if is_file else payload.page_size,
    )

    if payload.format in ("preview", "json"):
        return {
            "success": True,
            "data": {
                "total": total,
                "selected_fields": fields,
                "column_labels": {f: EXPORT_COLUMN_LABELS[f] for f in fields},
                "page": payload.page,
                "page_size": payload.page_size,
                "rows": rows,
            },
        }

    await export_service.log_export(db, admin_user, payload.format, len(rows), fields)

    if payload.format == "csv":
        data = export_service.generate_csv_bytes(fields, rows)
        return Response(
            content=data,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=mcaet_students_report.csv"},
        )

    if payload.format == "xlsx":
        data = export_service.generate_xlsx_bytes(fields, rows)
        return Response(
            content=data,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": "attachment; filename=mcaet_students_report.xlsx"},
        )

    pdf_bytes = export_service.generate_pdf_bytes(fields, rows)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=mcaet_students_report.pdf"},
    )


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


@router.get("/students/me/academic-summary")
async def get_my_consolidated_academic_summary(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await academic_report_service.build_consolidated_report(db, ctx["student"]["_id"])
    return {"success": True, "data": data}


@router.get("/students/me/academic-summary/pdf")
async def download_my_consolidated_academic_pdf(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Response:
    report = await academic_report_service.build_consolidated_report(db, ctx["student"]["_id"])
    pdf_bytes = academic_report_service.generate_consolidated_pdf_bytes(report)
    enr = ctx["student"].get("enrollment_number", "student")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=MCAET_Academic_Summary_{enr}.pdf"},
    )


@router.get("/students/{student_id}/academic-summary/pdf")
async def download_student_academic_summary_pdf(
    student_id: str,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Response:
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        soid = to_object_id(student_id)
        student = await db["students"].find_one({"_id": soid}) if soid else None
        if not student:
            raise NotFoundException("Student record not found")
        if not student_matches_assignments(student, ctx["assignments"]):
            raise ForbiddenException("Student is outside your assigned faculty scope")
    report = await academic_report_service.build_consolidated_report(db, student_id)
    pdf_bytes = academic_report_service.generate_consolidated_pdf_bytes(report)
    enr = report["student"].get("enrollment_number", student_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=MCAET_Academic_Summary_{enr}.pdf"},
    )
