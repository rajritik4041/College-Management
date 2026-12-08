from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_active_student, require_admin, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.curriculum_scholarships import (
    ScholarshipAppReviewSchema,
    ScholarshipApplySchema,
    ScholarshipCreateSchema,
    ScholarshipUpdateSchema,
)
from app.services.scholarship_service import scholarship_service

router = APIRouter(prefix="/scholarships", tags=["Scholarships"])


@router.get("")
async def list_scholarships(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await scholarship_service.list_scholarships(db, current_user)
    return {"success": True, "data": data}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_scholarship(
    payload: ScholarshipCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await scholarship_service.create_scholarship(db, admin_user, payload)
    return {"success": True, "data": data}


@router.put("/{scholarship_id}")
async def update_scholarship(
    scholarship_id: str,
    payload: ScholarshipUpdateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await scholarship_service.update_scholarship(db, admin_user, scholarship_id, payload)
    return {"success": True, "data": data}


@router.post("/{scholarship_id}/apply", status_code=status.HTTP_201_CREATED)
async def apply_scholarship(
    scholarship_id: str,
    payload: ScholarshipApplySchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await scholarship_service.apply_scholarship(db, ctx["user"], ctx["student"], scholarship_id, payload)
    return {"success": True, "data": data}


@router.get("/applications")
async def list_scholarship_applications(
    scholarship_id: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await scholarship_service.list_applications(db, scholarship_id=scholarship_id, status_filter=status_filter)
    return {"success": True, "data": data}


@router.post("/applications/{app_id}/review")
async def review_scholarship_application(
    app_id: str,
    payload: ScholarshipAppReviewSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await scholarship_service.review_application(db, admin_user, app_id, payload)
    return {"success": True, "data": data}
