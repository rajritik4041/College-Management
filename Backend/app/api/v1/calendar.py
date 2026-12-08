from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_admin, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.academic_ops import CalendarEventCreateSchema, CalendarEventUpdateSchema
from app.services.calendar_service import calendar_service

router = APIRouter(prefix="/calendar", tags=["Academic Calendar"])


@router.get("")
async def list_calendar_events(
    academic_session: Optional[str] = Query(default=None),
    event_type: Optional[str] = Query(default=None),
    department_code: Optional[str] = Query(default=None),
    semester_number: Optional[int] = Query(default=None),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data: List[Dict[str, Any]] = await calendar_service.list_events(
        db,
        current_user,
        academic_session=academic_session,
        event_type=event_type,
        department_code=department_code,
        semester_number=semester_number,
    )
    return {"success": True, "data": data}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_calendar_event(
    payload: CalendarEventCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await calendar_service.create_event(db, admin_user, payload)
    return {"success": True, "data": data}


@router.put("/{event_id}")
async def update_calendar_event(
    event_id: str,
    payload: CalendarEventUpdateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await calendar_service.update_event(db, admin_user, event_id, payload)
    return {"success": True, "data": data}


@router.delete("/{event_id}")
async def delete_calendar_event(
    event_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    await calendar_service.delete_event(db, admin_user, event_id)
    return {"success": True, "data": {"deleted": True}}
