from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel

from app.core.permissions import require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.services.notification_service import (
    get_notification_preferences,
    list_user_notifications,
    mark_all_notifications_read,
    mark_notification_read,
    update_notification_preferences,
)

router = APIRouter(prefix="/notifications", tags=["Notifications"])


class NotificationPreferencesUpdateSchema(BaseModel):
    in_app_enabled: Optional[bool] = None
    email_enabled: Optional[bool] = None
    categories: Optional[Dict[str, bool]] = None


@router.get("")
async def get_my_notifications(
    unread_only: bool = Query(default=False),
    category: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=100),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await list_user_notifications(
        db,
        current_user["_id"],
        unread_only=unread_only,
        category=category,
        page=page,
        limit=limit,
    )
    return {"success": True, "data": data}


@router.get("/preferences")
async def get_my_notification_preferences(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await get_notification_preferences(db, current_user["_id"])
    return {"success": True, "data": data}


@router.put("/preferences")
async def save_my_notification_preferences(
    payload: NotificationPreferencesUpdateSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await update_notification_preferences(db, current_user["_id"], payload.model_dump(exclude_none=True))
    return {"success": True, "data": data}


@router.patch("/{notification_id}/read")
async def read_single_notification(
    notification_id: str,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    updated = await mark_notification_read(db, current_user["_id"], notification_id)
    return {"success": True, "data": {"updated": updated}}


@router.post("/read-all")
async def read_all_notifications(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    count = await mark_all_notifications_read(db, current_user["_id"])
    return {"success": True, "data": {"marked_read": count}}
