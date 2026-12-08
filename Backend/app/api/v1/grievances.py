from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_admin, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.placement_alumni_support import (
    FeedbackCreateSchema,
    GrievanceCreateSchema,
    GrievanceRespondSchema,
)
from app.services.grievance_feedback_service import grievance_feedback_service

router = APIRouter(tags=["Feedback & Grievances"])


@router.post("/feedback", status_code=status.HTTP_201_CREATED)
async def submit_feedback(
    payload: FeedbackCreateSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await grievance_feedback_service.submit_feedback(db, current_user, payload)
    return {"success": True, "data": data}


@router.get("/feedback")
async def list_feedback(
    category: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await grievance_feedback_service.list_feedback(db, category=category)
    return {"success": True, "data": data}


@router.post("/grievances", status_code=status.HTTP_201_CREATED)
async def create_grievance(
    payload: GrievanceCreateSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await grievance_feedback_service.create_grievance(db, current_user, payload)
    return {"success": True, "data": data}


@router.get("/grievances/my")
async def list_my_grievances(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await grievance_feedback_service.list_my_grievances(db, current_user)
    return {"success": True, "data": data}


@router.get("/grievances/track/{ticket_id}")
async def track_grievance(
    ticket_id: str,
    _: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await grievance_feedback_service.track_ticket(db, ticket_id)
    return {"success": True, "data": data}


@router.get("/grievances")
async def list_grievances(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    assigned_department: Optional[str] = Query(default=None),
    staff_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await grievance_feedback_service.list_grievances_staff(
        db,
        staff_user,
        status_filter=status_filter,
        category=category,
        assigned_department=assigned_department,
    )
    return {"success": True, "data": data}


@router.post("/grievances/{ticket_obj_id}/respond")
async def respond_grievance(
    ticket_obj_id: str,
    payload: GrievanceRespondSchema,
    staff_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await grievance_feedback_service.respond_grievance(db, staff_user, ticket_obj_id, payload)
    return {"success": True, "data": data}
