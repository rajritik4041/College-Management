from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query

from app.core.permissions import require_approved_professor
from app.database.mongodb import get_database
from app.schemas.professor import ProfessorProfileUpdateSchema, VerificationDecisionSchema
from app.services.professor_service import professor_service
from app.utils.mongo import serialize_doc, serialize_list

router = APIRouter(prefix="/professors", tags=["Professors"])


@router.get("/dashboard")
async def get_professor_dashboard(
    ctx: Dict[str, Any] = Depends(require_approved_professor),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await professor_service.get_dashboard(db, ctx["professor"], ctx["assignments"])
    return {"success": True, "data": data}


@router.get("/assignments")
async def get_my_assignments(
    ctx: Dict[str, Any] = Depends(require_approved_professor),
) -> Dict[str, Any]:
    return {
        "success": True,
        "data": {
            "professor": serialize_doc(ctx["professor"]),
            "assignments": serialize_list(ctx["assignments"]),
        },
    }


@router.get("/students")
async def list_assigned_students(
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    academic_year: Optional[int] = Query(default=None, ge=1, le=5),
    semester: Optional[int] = Query(default=None, ge=0, le=8),
    section_name: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    approval_status: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    ctx: Dict[str, Any] = Depends(require_approved_professor),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await professor_service.list_assigned_students(
        db,
        ctx["assignments"],
        department_code=department_code,
        programme_code=programme_code,
        academic_year=academic_year,
        semester=semester,
        section_name=section_name,
        status_filter=status_filter,
        approval_status=approval_status,
        search=search,
        page=page,
        page_size=page_size,
    )
    return {"success": True, "data": data}


@router.get("/students/{student_id}")
async def get_assigned_student_detail(
    student_id: str,
    ctx: Dict[str, Any] = Depends(require_approved_professor),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await professor_service.get_student_detail_for_professor(db, ctx["assignments"], student_id)
    return {"success": True, "data": data}


@router.post("/students/{student_id}/verify")
async def verify_student_record(
    student_id: str,
    payload: VerificationDecisionSchema,
    ctx: Dict[str, Any] = Depends(require_approved_professor),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await professor_service.verify_student_record(
        db,
        user=ctx["user"],
        assignments=ctx["assignments"],
        student_id=student_id,
        payload=payload,
    )
    return {"success": True, "data": data}


@router.post("/students/{student_id}/registration-decision")
async def professor_decide_student_registration(
    student_id: str,
    payload: VerificationDecisionSchema,
    ctx: Dict[str, Any] = Depends(require_approved_professor),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await professor_service.decide_student_registration(
        db,
        user=ctx["user"],
        assignments=ctx["assignments"],
        student_id=student_id,
        decision=payload.decision,
        remarks=payload.remarks,
    )
    return {"success": True, "data": data}


@router.get("/verification-history")
async def get_verification_history(
    ctx: Dict[str, Any] = Depends(require_approved_professor),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await professor_service.get_verification_history(db, ctx["user"]["_id"])
    return {"success": True, "data": data}


@router.patch("/me")
async def update_professor_profile(
    payload: ProfessorProfileUpdateSchema,
    ctx: Dict[str, Any] = Depends(require_approved_professor),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await professor_service.update_profile(db, ctx["professor"], payload)
    return {"success": True, "data": data}
