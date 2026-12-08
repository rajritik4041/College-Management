from typing import Any, Dict, Optional

import jwt
from fastapi import APIRouter, Depends, Query, status
from fastapi.security import HTTPAuthorizationCredentials

from app.core.permissions import bearer_scheme, require_admin, require_roles
from app.core.security import decode_jwt_token
from app.database.mongodb import get_database
from app.models.enums import UserAccountStatus, UserRole
from app.schemas.placement_alumni_support import (
    AlumniEventCreateSchema,
    AlumniProfileUpdateSchema,
    AlumniRegisterSchema,
    AlumniVerifySchema,
)
from app.services.alumni_service import alumni_service
from app.utils.mongo import to_object_id

router = APIRouter(prefix="/alumni", tags=["Alumni"])


async def _optional_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Any = Depends(get_database),
) -> Optional[Dict[str, Any]]:
    if not credentials or not credentials.credentials:
        return None
    try:
        payload = decode_jwt_token(credentials.credentials, expected_type="access")
        user_oid = to_object_id(payload.get("sub"))
        if not user_oid:
            return None
        user = await db["users"].find_one({"_id": user_oid})
        if not user or user.get("status") in {UserAccountStatus.SUSPENDED.value, UserAccountStatus.REJECTED.value}:
            return None
        return user
    except jwt.InvalidTokenError:
        return None


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_alumni(
    payload: AlumniRegisterSchema,
    current_user: Optional[Dict[str, Any]] = Depends(_optional_current_user),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await alumni_service.register_alumni(db, current_user, payload)
    return {"success": True, "data": data}


@router.get("/me")
async def get_my_alumni_profile(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await alumni_service.get_my_alumni_profile(db, current_user)
    return {"success": True, "data": data}


@router.put("/me/consent")
async def update_my_alumni_profile(
    payload: AlumniProfileUpdateSchema,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await alumni_service.update_my_alumni_profile(db, current_user, payload)
    return {"success": True, "data": data}


@router.post("/{alumni_id}/verify")
async def verify_alumni(
    alumni_id: str,
    payload: AlumniVerifySchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await alumni_service.verify_alumni(db, admin_user, alumni_id, payload)
    return {"success": True, "data": data}


@router.get("/directory")
async def list_alumni_directory(
    department_code: Optional[str] = Query(default=None),
    graduation_year: Optional[int] = Query(default=None),
    verification_status: Optional[str] = Query(default=None),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await alumni_service.list_directory(
        db,
        current_user,
        department_code=department_code,
        graduation_year=graduation_year,
        verification_status=verification_status,
    )
    return {"success": True, "data": data}


@router.get("/events")
async def list_alumni_events(
    _: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await alumni_service.list_events(db)
    return {"success": True, "data": data}


@router.post("/events", status_code=status.HTTP_201_CREATED)
async def create_alumni_event(
    payload: AlumniEventCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await alumni_service.create_event(db, admin_user, payload)
    return {"success": True, "data": data}


@router.delete("/events/{event_id}")
async def delete_alumni_event(
    event_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await alumni_service.delete_event(db, admin_user, event_id)
    return {"success": True, "data": data}
