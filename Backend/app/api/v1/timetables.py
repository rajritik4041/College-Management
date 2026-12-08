from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_admin, require_approved_professor, require_roles
from app.database.mongodb import get_database
from app.models.enums import ProfessorApprovalStatus, UserRole
from app.schemas.academic_ops import TimetableSlotCreateSchema, TimetableSlotUpdateSchema
from app.services.timetable_service import timetable_service
from app.utils.mongo import serialize_list

router = APIRouter(prefix="/timetables", tags=["Timetables"])


@router.get("/my")
async def get_my_timetable(
    academic_session: Optional[str] = Query(default=None),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    if current_user["role"] == UserRole.PROFESSOR.value:
        await require_approved_professor(current_user, db)
    data = await timetable_service.get_my_timetable(db, current_user, academic_session=academic_session)
    return {"success": True, "data": data}


@router.get("/faculty-options")
async def get_approved_faculty_options(
    department_code: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    query: Dict[str, Any] = {"approval_status": ProfessorApprovalStatus.APPROVED.value}
    if department_code:
        query["department_code"] = department_code.strip().upper()
    profs = await db["professors"].find(query).sort("full_name", 1).to_list(length=300)
    return {"success": True, "data": serialize_list(profs)}


@router.get("")
async def list_timetables(
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    semester_number: Optional[int] = Query(default=None),
    section_name: Optional[str] = Query(default=None),
    academic_session: Optional[str] = Query(default=None),
    faculty_id: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await timetable_service.list_admin_timetables(
        db,
        department_code=department_code,
        programme_code=programme_code,
        semester_number=semester_number,
        section_name=section_name,
        academic_session=academic_session,
        faculty_id=faculty_id,
    )
    return {"success": True, "data": data}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_timetable_slot(
    payload: TimetableSlotCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await timetable_service.create_slot(db, admin_user, payload)
    return {"success": True, "data": data}


@router.put("/{slot_id}")
async def update_timetable_slot(
    slot_id: str,
    payload: TimetableSlotUpdateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await timetable_service.update_slot(db, admin_user, slot_id, payload)
    return {"success": True, "data": data}


@router.delete("/{slot_id}")
async def delete_timetable_slot(
    slot_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    await timetable_service.delete_slot(db, admin_user, slot_id)
    return {"success": True, "data": {"deleted": True}}
