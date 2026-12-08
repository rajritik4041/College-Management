from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_active_student, require_admin
from app.database.mongodb import get_database
from app.schemas.examinations_certs import CertificateRequestCreateSchema, CertificateReviewSchema
from app.services.certificate_service import certificate_service

router = APIRouter(prefix="/certificates", tags=["Certificates"])


@router.post("", status_code=status.HTTP_201_CREATED)
async def request_certificate(
    payload: CertificateRequestCreateSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await certificate_service.submit_request(db, ctx["user"], ctx["student"], payload)
    return {"success": True, "data": data}


@router.get("/my")
async def list_my_certificates(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await certificate_service.list_my_requests(db, ctx["student"]["_id"])
    return {"success": True, "data": data}


@router.get("")
async def list_admin_certificates(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    certificate_type: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await certificate_service.list_admin_requests(db, status_filter=status_filter, certificate_type=certificate_type)
    return {"success": True, "data": data}


@router.post("/{request_id}/review")
async def review_or_issue_certificate(
    request_id: str,
    payload: CertificateReviewSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await certificate_service.review_and_issue(db, admin_user, request_id, payload)
    return {"success": True, "data": data}


@router.get("/{request_id}/download-url")
async def download_issued_certificate(
    request_id: str,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await certificate_service.get_issued_download_url(db, ctx["student"], request_id)
    return {"success": True, "data": data}
