from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Query, status

from app.core.permissions import require_active_student, require_admin, require_roles
from app.database.mongodb import get_database
from app.models.enums import UserRole
from app.schemas.placement_alumni_support import (
    PlacementApplicationStatusSchema,
    PlacementApplySchema,
    PlacementOpportunityCreateSchema,
    PlacementOpportunityUpdateSchema,
    PlacementProfileUpsertSchema,
)
from app.services.placement_service import placement_service

router = APIRouter(prefix="/placements", tags=["Placements"])


@router.get("/profile/me")
async def get_my_placement_profile(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.get_my_profile(db, ctx["student"])
    return {"success": True, "data": data}


@router.put("/profile/me")
async def upsert_my_placement_profile(
    payload: PlacementProfileUpsertSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.upsert_my_profile(db, ctx["user"], ctx["student"], payload)
    return {"success": True, "data": data}


@router.get("/opportunities")
async def list_opportunities(
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    skill: Optional[str] = Query(default=None),
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.list_opportunities(
        db, current_user, department_code=department_code, programme_code=programme_code, skill=skill
    )
    return {"success": True, "data": data}


@router.post("/opportunities", status_code=status.HTTP_201_CREATED)
async def create_opportunity(
    payload: PlacementOpportunityCreateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.create_opportunity(db, admin_user, payload)
    return {"success": True, "data": data}


@router.put("/opportunities/{opp_id}")
async def update_opportunity(
    opp_id: str,
    payload: PlacementOpportunityUpdateSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.update_opportunity(db, admin_user, opp_id, payload)
    return {"success": True, "data": data}


@router.post("/opportunities/{opp_id}/apply", status_code=status.HTTP_201_CREATED)
async def apply_to_opportunity(
    opp_id: str,
    payload: PlacementApplySchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.apply_to_opportunity(db, ctx["user"], ctx["student"], opp_id, payload)
    return {"success": True, "data": data}


@router.get("/applications/my")
async def list_my_applications(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.list_my_applications(db, ctx["student"])
    return {"success": True, "data": data}


@router.get("/opportunities/{opp_id}/applications")
async def list_opportunity_applications(
    opp_id: str,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.list_opportunity_applications(db, admin_user, opp_id)
    return {"success": True, "data": data}


@router.post("/applications/{app_id}/status")
async def update_application_status(
    app_id: str,
    payload: PlacementApplicationStatusSchema,
    admin_user: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.update_application_status(db, admin_user, app_id, payload)
    return {"success": True, "data": data}


@router.get("/candidates")
async def search_candidates(
    department_code: Optional[str] = Query(default=None),
    programme_code: Optional[str] = Query(default=None),
    semester_number: Optional[int] = Query(default=None),
    skill: Optional[str] = Query(default=None),
    _: Dict[str, Any] = Depends(require_admin),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.search_candidates(
        db,
        department_code=department_code,
        programme_code=programme_code,
        semester_number=semester_number,
        skill=skill,
    )
    return {"success": True, "data": data}


@router.get("/stats")
async def get_placement_stats(
    _: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT, UserRole.PROFESSOR, UserRole.ADMIN)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await placement_service.get_placement_stats(db)
    return {"success": True, "data": data}
