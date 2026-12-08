from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_approved_professor, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.notices import NoticeCreateSchema, NoticeUpdateSchema
from app.services.notice_service import notice_service

router = APIRouter(prefix="/notices", tags=["Notices"])


@router.get("")
async def list_notices(
    category: Optional[str] = Query(default=None),
    section_group: Optional[str] = Query(default=None),
    include_expired: bool = Query(default=True),
    search: Optional[str] = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=40, ge=1, le=100),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await notice_service.list_notices_for_user(
        db,
        current_user,
        category=category,
        section_group=section_group,
        include_expired=include_expired,
        search=search,
        page=page,
        page_size=page_size,
    )
    return {"success": True, "data": data}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_notice(
    payload: NoticeCreateSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await notice_service.create_notice(db, current_user, payload, assignments=assignments)
    return {"success": True, "data": data}


@router.put("/{notice_id}")
async def update_notice(
    notice_id: str,
    payload: NoticeUpdateSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    assignments = []
    if current_user["role"] == UserRole.PROFESSOR.value:
        ctx = await require_approved_professor(current_user, db)
        assignments = ctx["assignments"]
    data = await notice_service.update_notice(db, current_user, notice_id, payload, assignments=assignments)
    return {"success": True, "data": data}


@router.post("/{notice_id}/publish")
async def publish_notice(
    notice_id: str,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    if current_user["role"] == UserRole.PROFESSOR.value:
        await require_approved_professor(current_user, db)
    data = await notice_service.publish_notice(db, current_user, notice_id)
    return {"success": True, "data": data}


@router.delete("/{notice_id}")
async def delete_notice(
    notice_id: str,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    if current_user["role"] == UserRole.PROFESSOR.value:
        await require_approved_professor(current_user, db)
    await notice_service.delete_notice(db, current_user, notice_id)
    return {"success": True, "data": {"deleted": True}}


@router.get("/{notice_id}/attachment-url")
async def get_notice_attachment_url(
    notice_id: str,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await notice_service.get_attachment_access_url(db, current_user, notice_id)
    return {"success": True, "data": data}
