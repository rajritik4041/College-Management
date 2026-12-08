from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import FileResponse

from app.core.permissions import require_admin, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.placement_alumni_support import BackupRestoreSchema, SavedReportFilterCreateSchema
from app.services.global_search_backup_service import global_search_backup_service

router = APIRouter(tags=["Global Search & System Operations"])


@router.get("/admin/global-search")
async def global_search(
    q: Optional[str] = Query(default=None),
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    academic_session: Optional[str] = Query(default=None),
    semester_number: Optional[int] = Query(default=None),
    role_filter: str = Query(default="all"),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await global_search_backup_service.global_search(
        db,
        q=q,
        department_code=department_code,
        programme_code=programme_code,
        academic_session=academic_session,
        semester_number=semester_number,
        role_filter=role_filter,
    )
    return {"success": True, "data": data}


@router.get("/reports/saved-filters")
async def list_saved_report_filters(
    user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await global_search_backup_service.list_saved_filters(db, user)
    return {"success": True, "data": data}


@router.post("/reports/saved-filters", status_code=status.HTTP_201_CREATED)
async def create_saved_report_filter(
    payload: SavedReportFilterCreateSchema,
    user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await global_search_backup_service.create_saved_filter(db, user, payload)
    return {"success": True, "data": data}


@router.delete("/reports/saved-filters/{filter_id}")
async def delete_saved_report_filter(
    filter_id: str,
    user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN, UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await global_search_backup_service.delete_saved_filter(db, user, filter_id)
    return {"success": True, "data": data}


@router.get("/admin/system/health-metrics")
async def get_system_health_metrics(
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await global_search_backup_service.get_health_metrics(db)
    return {"success": True, "data": data}


@router.post("/admin/system/backups", status_code=status.HTTP_201_CREATED)
async def create_database_backup(
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await global_search_backup_service.create_backup(db, admin_user)
    return {"success": True, "data": data}


@router.get("/admin/system/backups")
async def list_database_backups(
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await global_search_backup_service.list_backups(db)
    return {"success": True, "data": data}


@router.get("/admin/system/backups/{backup_id}/download")
async def download_database_backup(
    backup_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
):
    path = await global_search_backup_service.get_backup_file_path(db, admin_user, backup_id)
    return FileResponse(path=str(path), media_type="application/json", filename=path.name)


@router.post("/admin/system/backups/{backup_id}/restore")
async def restore_database_backup(
    backup_id: str,
    payload: BackupRestoreSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await global_search_backup_service.restore_backup(db, admin_user, backup_id, payload)
    return {"success": True, "data": data}
