from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_admin, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.curriculum_scholarships import (
    CurriculumUpsertSchema,
    FacultyAllocationCreateSchema,
    SubjectCreateSchema,
)
from app.services.curriculum_service import curriculum_service

router = APIRouter(prefix="/curriculum", tags=["Curriculum & Subjects"])


@router.get("/my")
async def get_my_curriculum(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await curriculum_service.get_my_curriculum(db, current_user)
    return {"success": True, "data": data}


@router.get("/subjects")
async def list_subjects(
    academic_session: Optional[str] = Query(default=None),
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    semester_number: Optional[int] = Query(default=None),
    _: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR, UserRole.STUDENT)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await curriculum_service.list_subjects(
        db,
        academic_session=academic_session,
        department_code=department_code,
        programme_code=programme_code,
        semester_number=semester_number,
    )
    return {"success": True, "data": data}


@router.post("/subjects", status_code=status.HTTP_201_CREATED)
async def create_subject(
    payload: SubjectCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await curriculum_service.create_subject(db, admin_user, payload)
    return {"success": True, "data": data}


@router.get("/snapshots")
async def list_curriculum_snapshots(
    academic_session: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await curriculum_service.list_curricula(db, academic_session=academic_session, programme_code=programme_code)
    return {"success": True, "data": data}


@router.put("/snapshots")
async def upsert_curriculum_snapshot(
    payload: CurriculumUpsertSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await curriculum_service.upsert_curriculum_snapshot(db, admin_user, payload)
    return {"success": True, "data": data}


@router.post("/allocations", status_code=status.HTTP_201_CREATED)
async def allocate_faculty_subject(
    payload: FacultyAllocationCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await curriculum_service.allocate_faculty_subject(db, admin_user, payload)
    return {"success": True, "data": data}


@router.get("/faculty-workload")
async def get_faculty_workload(
    academic_session: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await curriculum_service.get_faculty_workload(db, academic_session=academic_session)
    return {"success": True, "data": data}
