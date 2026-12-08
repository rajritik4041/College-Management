from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_admin
from app.database.mongodb import get_database
from app.schemas.admin import (
    AcademicSessionUpsertSchema,
    AccountStatusUpdateSchema,
    AdminStudentDecisionSchema,
    DepartmentUpsertSchema,
    ProfessorApprovalDecisionSchema,
    ProfessorAssignmentCreateSchema,
    ProgrammeUpsertSchema,
    SectionUpsertSchema,
    SystemSettingUpdateSchema,
)
from app.services.admin_service import admin_service

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/dashboard")
async def admin_dashboard(
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.get_dashboard_overview(db)
    return {"success": True, "data": data}


@router.get("/professors")
async def admin_list_professors(
    approval_status: Optional[str] = Query(default=None),
    department_code: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.list_professors(
        db,
        approval_status=approval_status,
        department_code=department_code,
        search=search,
    )
    return {"success": True, "data": data}


@router.post("/professors/{professor_id}/decision")
async def admin_decide_professor(
    professor_id: str,
    payload: ProfessorApprovalDecisionSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.decide_professor_approval(db, admin_user, professor_id, payload)
    return {"success": True, "data": data}


@router.post("/professor-assignments", status_code=status.HTTP_201_CREATED)
async def admin_assign_professor(
    payload: ProfessorAssignmentCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.assign_professor(db, admin_user, payload)
    return {"success": True, "data": data}


@router.delete("/professor-assignments/{assignment_id}")
async def admin_remove_assignment(
    assignment_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    await admin_service.remove_professor_assignment(db, admin_user, assignment_id)
    return {"success": True, "data": {"deleted": True}}


@router.get("/students")
async def admin_list_students(
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    academic_year: Optional[int] = Query(default=None, ge=1, le=5),
    semester: Optional[int] = Query(default=None, ge=0, le=8),
    section_name: Optional[str] = Query(default=None),
    application_status: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.list_students(
        db,
        department_code=department_code,
        programme_code=programme_code,
        academic_year=academic_year,
        semester=semester,
        section_name=section_name,
        application_status=application_status,
        search=search,
        page=page,
        page_size=page_size,
    )
    return {"success": True, "data": data}


@router.get("/students/{student_id}")
async def admin_get_student_detail(
    student_id: str,
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.get_student_full_admin(db, student_id)
    return {"success": True, "data": data}


@router.post("/students/{student_id}/decision")
async def admin_decide_student(
    student_id: str,
    payload: AdminStudentDecisionSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.decide_student_final_approval(db, admin_user, student_id, payload)
    return {"success": True, "data": data}


@router.patch("/users/{user_id}/status")
async def admin_update_user_status(
    user_id: str,
    payload: AccountStatusUpdateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.update_account_status(db, admin_user, user_id, payload)
    return {"success": True, "data": data}


@router.put("/departments")
async def admin_upsert_department(
    payload: DepartmentUpsertSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.upsert_department(db, admin_user, payload)
    return {"success": True, "data": data}


@router.put("/programmes")
async def admin_upsert_programme(
    payload: ProgrammeUpsertSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.upsert_programme(db, admin_user, payload)
    return {"success": True, "data": data}


@router.put("/sessions")
async def admin_upsert_session(
    payload: AcademicSessionUpsertSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.upsert_session(db, admin_user, payload)
    return {"success": True, "data": data}


@router.put("/sections")
async def admin_upsert_section(
    payload: SectionUpsertSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.upsert_section(db, admin_user, payload)
    return {"success": True, "data": data}


@router.get("/correction-requests")
async def admin_list_correction_requests(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.list_correction_requests(db, status_filter)
    return {"success": True, "data": data}


@router.post("/correction-requests/{request_id}/resolve")
async def admin_resolve_correction_request(
    request_id: str,
    decision: str = Query(..., pattern=r"^(approved|rejected)$"),
    remarks: str = Query(default=""),
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.resolve_correction_request(db, admin_user, request_id, decision, remarks)
    return {"success": True, "data": data}


@router.get("/audit-logs")
async def admin_list_audit_logs(
    action: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=40, ge=1, le=100),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.list_audit_logs(db, action=action, page=page, page_size=page_size)
    return {"success": True, "data": data}


@router.get("/settings")
async def admin_get_settings(
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.get_system_settings(db)
    return {"success": True, "data": data}


@router.put("/settings/{key}")
async def admin_update_setting(
    key: str,
    payload: SystemSettingUpdateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await admin_service.update_system_setting(db, admin_user, key, payload)
    return {"success": True, "data": data}
