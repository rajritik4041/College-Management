from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_active_student, require_admin, require_approved_professor, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.academic_ops import AttendanceMarkSchema, AttendanceUpdateSchema
from app.services.attendance_service import attendance_service

router = APIRouter(prefix="/attendance", tags=["Attendance"])


@router.get("/roster")
async def get_attendance_roster(
    department_code: str = Query(...),
    programme_code: str = Query(...),
    semester_number: int = Query(..., ge=1, le=8),
    section_name: str = Query(...),
    subject_code: str = Query(...),
    attendance_date: str = Query(..., pattern=r"^\d{4}-\d{2}-\d{2}$"),
    session_label: str = Query(default="Regular"),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await attendance_service.get_roster(
        db,
        current_user,
        assignments,
        department_code=department_code,
        programme_code=programme_code,
        semester_number=semester_number,
        section_name=section_name,
        subject_code=subject_code,
        attendance_date=attendance_date,
        session_label=session_label,
    )
    return {"success": True, "data": data}


@router.post("/mark", status_code=status.HTTP_201_CREATED)
async def mark_attendance(
    payload: AttendanceMarkSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    professor = None
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
        professor = ctx["professor"]
    data = await attendance_service.mark_attendance(db, current_user, professor, assignments, payload)
    return {"success": True, "data": data}


@router.patch("/{record_id}")
async def update_attendance(
    record_id: str,
    payload: AttendanceUpdateSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await attendance_service.update_attendance(db, current_user, assignments, record_id, payload)
    return {"success": True, "data": data}


@router.get("/my")
async def get_my_attendance(
    semester_number: Optional[int] = Query(default=None),
    subject_code: Optional[str] = Query(default=None),
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await attendance_service.get_student_summary(
        db,
        ctx["student"],
        semester_number=semester_number,
        subject_code=subject_code,
    )
    return {"success": True, "data": data}


@router.get("/reports")
async def get_admin_attendance_reports(
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    semester_number: Optional[int] = Query(default=None),
    subject_code: Optional[str] = Query(default=None),
    date_from: Optional[str] = Query(default=None),
    date_to: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await attendance_service.get_admin_reports(
        db,
        department_code=department_code,
        programme_code=programme_code,
        semester_number=semester_number,
        subject_code=subject_code,
        date_from=date_from,
        date_to=date_to,
    )
    return {"success": True, "data": data}
