from typing import Any, Dict

from fastapi import APIRouter, Depends, status
from fastapi.responses import Response

from app.core.permissions import require_active_student, require_admin, require_approved_professor, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.examinations_certs import (
    ExamApplicationVerifySchema,
    ExamFormSubmitSchema,
    ExamResultsPublishSchema,
    ExaminationCreateSchema,
    ExaminationUpdateSchema,
)
from app.services.examination_service import examination_service

router = APIRouter(prefix="/examinations", tags=["Examinations"])


@router.get("/my")
async def list_student_examinations(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await examination_service.list_examinations_for_student(db, ctx["student"])
    return {"success": True, "data": data}


@router.get("")
async def list_staff_examinations(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await examination_service.list_examinations_staff(db, current_user, assignments)
    return {"success": True, "data": data}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_examination(
    payload: ExaminationCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await examination_service.create_examination(db, admin_user, payload)
    return {"success": True, "data": data}


@router.put("/{exam_id}")
async def update_examination(
    exam_id: str,
    payload: ExaminationUpdateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await examination_service.update_examination(db, admin_user, exam_id, payload)
    return {"success": True, "data": data}


@router.post("/{exam_id}/apply", status_code=status.HTTP_201_CREATED)
async def submit_exam_application(
    exam_id: str,
    payload: ExamFormSubmitSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await examination_service.submit_exam_form(db, ctx["user"], ctx["student"], exam_id, payload)
    return {"success": True, "data": data}


@router.get("/{exam_id}/applications")
async def list_exam_applications(
    exam_id: str,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await examination_service.list_exam_applications(db, current_user, assignments, exam_id)
    return {"success": True, "data": data}


@router.post("/applications/{app_id}/verify")
async def verify_exam_application(
    app_id: str,
    payload: ExamApplicationVerifySchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await examination_service.verify_exam_application(db, current_user, assignments, app_id, payload)
    return {"success": True, "data": data}


@router.post("/{exam_id}/publish-results")
async def publish_exam_results(
    exam_id: str,
    payload: ExamResultsPublishSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await examination_service.publish_exam_results(db, admin_user, exam_id, payload)
    return {"success": True, "data": data}


@router.get("/applications/{app_id}/admit-card/pdf")
async def download_admit_card_pdf(
    app_id: str,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Response:
    pdf_bytes = await examination_service.generate_admit_card_pdf(db, ctx["user"], ctx["student"], app_id)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=MCAET_Admit_Card_{app_id}.pdf"},
    )
