from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, File, Form, UploadFile, status

from app.core.permissions import require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.services.document_service import document_service

router = APIRouter(prefix="/documents", tags=["Documents"])


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_document(
    document_type: str = Form(...),
    replace_document_id: Optional[str] = Form(default=None),
    document_title: Optional[str] = Form(default=None),
    document_category: Optional[str] = Form(default=None),
    document_description: Optional[str] = Form(default=None),
    upload_date: Optional[str] = Form(default=None),
    file: UploadFile = File(...),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    raw_bytes = await file.read()
    data = await document_service.upload_document(
        db,
        user=current_user,
        document_type=document_type,
        original_filename=file.filename or "document",
        content_type=file.content_type or "application/octet-stream",
        data=raw_bytes,
        replace_document_id=replace_document_id,
        document_title=document_title,
        document_category=document_category,
        document_description=document_description,
        upload_date=upload_date,
    )
    return {"success": True, "data": data}


@router.get("/my")
async def list_my_documents(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await document_service.list_my_documents(db, current_user)
    return {"success": True, "data": data}


@router.get("/{document_id}/access-url")
async def get_document_access_url(
    document_id: str,
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await document_service.get_authorized_access_url(db, current_user, document_id)
    return {"success": True, "data": data}
