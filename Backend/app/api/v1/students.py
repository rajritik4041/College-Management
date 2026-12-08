from typing import Any, Dict

from fastapi import APIRouter, Depends, status

from app.core.permissions import require_active_student
from app.database.mongodb import get_database
from app.schemas.academic import (
    SemesterAdvanceSchema,
    SemesterCorrectionRequestCreate,
    SemesterUpdateSchema,
)
from app.schemas.student import (
    AdmissionInfoSchema,
    ClassTenthInfoSchema,
    ClassTwelfthInfoSchema,
    PersonalInfoSchema,
    PhdProfileSchema,
    PreviousQualificationCreateSchema,
    StudentProfilePermittedUpdateSchema,
)
from app.services.audit_service import log_audit_event
from app.services.profile_completion_service import compute_profile_completion
from app.services.student_service import student_service

router = APIRouter(prefix="/students", tags=["Students"])


@router.get("/me")
async def get_my_student_record(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.get_full_profile(db, ctx["student"])
    return {"success": True, "data": data}


@router.put("/me/personal")
async def update_personal_info(
    payload: PersonalInfoSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.save_personal_info(db, ctx["student"], payload)
    return {"success": True, "data": data}


@router.put("/me/admission")
async def update_admission_info(
    payload: AdmissionInfoSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.save_admission_info(db, ctx["student"], payload)
    return {"success": True, "data": data}


@router.put("/me/tenth")
async def update_tenth_info(
    payload: ClassTenthInfoSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.save_tenth_info(db, ctx["student"], payload)
    return {"success": True, "data": data}


@router.put("/me/twelfth")
async def update_twelfth_info(
    payload: ClassTwelfthInfoSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.save_twelfth_info(db, ctx["student"], payload)
    return {"success": True, "data": data}


@router.post("/me/qualifications", status_code=status.HTTP_201_CREATED)
async def add_previous_qualification(
    payload: PreviousQualificationCreateSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.add_previous_qualification(db, ctx["student"], payload)
    return {"success": True, "data": data}


@router.delete("/me/qualifications/{qualification_id}")
async def delete_previous_qualification(
    qualification_id: str,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    await student_service.delete_previous_qualification(db, ctx["student"], qualification_id)
    return {"success": True, "data": {"deleted": True}}


@router.put("/me/phd-profile")
async def update_phd_profile(
    payload: PhdProfileSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.save_phd_profile(db, ctx["student"], payload)
    return {"success": True, "data": data}


@router.patch("/me/permitted-profile")
async def update_permitted_profile(
    payload: StudentProfilePermittedUpdateSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.update_permitted_profile(db, ctx["student"], payload)
    return {"success": True, "data": data}


@router.post("/me/submit")
async def submit_application(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.submit_application(db, ctx["user"], ctx["student"])
    return {"success": True, "data": data}


@router.post("/me/correction-requests", status_code=status.HTTP_201_CREATED)
async def create_correction_request(
    payload: SemesterCorrectionRequestCreate,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.create_correction_request(db, ctx["user"], ctx["student"], payload)
    return {"success": True, "data": data}


@router.post("/me/semester/advance")
async def advance_semester(
    payload: SemesterAdvanceSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.advance_to_next_semester(db, ctx["user"], ctx["student"], payload)
    return {"success": True, "data": data}


@router.patch("/me/semester")
async def update_current_semester(
    payload: SemesterUpdateSchema,
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.update_semester(db, ctx["user"], ctx["student"], payload)
    return {"success": True, "data": data}


@router.get("/me/semester-history")
async def get_semester_history(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await student_service.get_semester_history(db, ctx["student"]["_id"])
    return {"success": True, "data": data}


@router.get("/me/completion")
async def get_my_profile_completion(
    ctx: Dict[str, Any] = Depends(require_active_student),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await compute_profile_completion(db, ctx["student"])
    return {"success": True, "data": data}
