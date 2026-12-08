from typing import Any, Dict

from fastapi import APIRouter, Depends, status

from app.core.permissions import require_active_student
from app.database.mongodb import get_database
from app.schemas.academic import SemesterResultCreateSchema
from app.services.academic_service import academic_service

router = APIRouter(prefix="/academic", tags=["Academic & Semesters"])


@router.get("/catalog")
async def get_institutional_catalog(db: Any = Depends(get_database)) -> Dict[str, Any]:
    """Publicly accessible catalog of active departments, programmes, sessions, sections, and verified institution metadata."""
    data = await academic_service.get_public_catalog(db)
    return {"success": True, "data": data}


@router.get("/semesters")
async def list_my_semesters(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await academic_service.list_student_semesters(db, ctx["student"]["_id"])
    return {"success": True, "data": data}


@router.post("/semesters", status_code=status.HTTP_201_CREATED)
async def submit_semester_result(
    payload: SemesterResultCreateSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await academic_service.upsert_semester_result(db, ctx["user"], ctx["student"], payload)
    return {"success": True, "data": data}
