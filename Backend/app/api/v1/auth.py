from typing import Any, Dict

from fastapi import APIRouter, Depends, Request, status

from app.core.config import get_settings
from app.core.permissions import get_current_user
from app.core.rate_limit import limiter
from app.database.mongodb import get_database
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    LogoutRequest,
    ProfessorRegisterRequest,
    ProfessorResubmitRequest,
    RefreshTokenRequest,
    ResendVerificationRequest,
    ResetPasswordRequest,
    StudentRegisterRequest,
    VerifyEmailRequest,
)
from app.services.auth_service import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])
settings = get_settings()


@router.post("/register/student", status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_LOGIN)
async def register_student(
    request: Request,
    payload: StudentRegisterRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.register_student(
        db,
        payload,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )
    return {"success": True, "data": data}


@router.post("/register/professor", status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_LOGIN)
async def register_professor(
    request: Request,
    payload: ProfessorRegisterRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.register_professor(
        db,
        payload,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )
    return {"success": True, "data": data}


@router.post("/register/professor/resubmit")
@limiter.limit(settings.RATE_LIMIT_LOGIN)
async def resubmit_professor(
    request: Request,
    payload: ProfessorResubmitRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.resubmit_professor_registration(
        db,
        payload,
        ip_address=request.client.host if request.client else None,
    )
    return {"success": True, "data": data}


@router.post("/verify-email")
@limiter.limit(settings.RATE_LIMIT_OTP)
async def verify_email(
    request: Request,
    payload: VerifyEmailRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.verify_email(
        db,
        payload,
        ip_address=request.client.host if request.client else None,
    )
    return {"success": True, "data": data}


@router.post("/resend-verification")
@limiter.limit(settings.RATE_LIMIT_OTP)
async def resend_verification(
    request: Request,
    payload: ResendVerificationRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.resend_verification(db, payload)
    return {"success": True, "data": data}


@router.post("/login")
@limiter.limit(settings.RATE_LIMIT_LOGIN)
async def login(
    request: Request,
    payload: LoginRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.login(
        db,
        payload,
        ip_address=request.client.host if request.client else None,
        user_agent=request.headers.get("user-agent"),
    )
    return {"success": True, "data": data}


@router.post("/refresh")
@limiter.limit(settings.RATE_LIMIT_LOGIN)
async def refresh_token(
    request: Request,
    payload: RefreshTokenRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.refresh_tokens(
        db,
        payload,
        ip_address=request.client.host if request.client else None,
    )
    return {"success": True, "data": data}


@router.post("/logout")
async def logout(
    payload: LogoutRequest,
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.logout(db, current_user, payload)
    return {"success": True, "data": data}


@router.post("/forgot-password")
@limiter.limit(settings.RATE_LIMIT_OTP)
async def forgot_password(
    request: Request,
    payload: ForgotPasswordRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.forgot_password(db, payload)
    return {"success": True, "data": data}


@router.post("/reset-password")
@limiter.limit(settings.RATE_LIMIT_OTP)
async def reset_password(
    request: Request,
    payload: ResetPasswordRequest,
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.reset_password(
        db,
        payload,
        ip_address=request.client.host if request.client else None,
    )
    return {"success": True, "data": data}


@router.get("/status")
async def account_status(
    current_user: Dict[str, Any] = Depends(get_current_user),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    data = await auth_service.get_account_status(db, current_user)
    return {"success": True, "data": data}
