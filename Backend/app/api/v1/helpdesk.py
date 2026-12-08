from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_active_student, require_approved_professor, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.support_erp import SupportTicketCreateSchema, SupportTicketReviewSchema
from app.services.helpdesk_service import helpdesk_service

router = APIRouter(prefix="/helpdesk", tags=["Student Helpdesk"])


@router.post("/tickets", status_code=status.HTTP_201_CREATED)
async def create_helpdesk_ticket(
    payload: SupportTicketCreateSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await helpdesk_service.create_ticket(db, ctx["user"], ctx["student"], payload)
    return {"success": True, "data": data}


@router.get("/tickets/my")
async def list_my_helpdesk_tickets(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await helpdesk_service.list_my_tickets(db, ctx["student"]["_id"])
    return {"success": True, "data": data}


@router.get("/tickets")
async def list_staff_helpdesk_tickets(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    category: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=40, ge=1, le=100),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await helpdesk_service.list_staff_tickets(
        db,
        current_user,
        assignments,
        status_filter=status_filter,
        category_filter=category,
        search=search,
        page=page,
        page_size=page_size,
    )
    return {"success": True, "data": data}


@router.post("/tickets/{ticket_id}/review")
async def review_helpdesk_ticket(
    ticket_id: str,
    payload: SupportTicketReviewSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await helpdesk_service.review_ticket(db, current_user, assignments, ticket_id, payload)
    return {"success": True, "data": data}
