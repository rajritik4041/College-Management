from typing import Any, Dict, List

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.exceptions import ForbiddenException, UnauthorizedException
from app.core.security import decode_jwt_token
from app.database.mongodb import get_database
from app.models.enums import (
    AccountApprovalStatus,
    ProfessorApprovalStatus,
    UserAccountStatus,
    UserRole,
)
from app.utils.mongo import to_object_id

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    if credentials is None or not credentials.credentials:
        raise UnauthorizedException("Missing bearer authorization token")

    try:
        payload = decode_jwt_token(credentials.credentials, expected_type="access")
    except jwt.ExpiredSignatureError:
        raise UnauthorizedException("Access token has expired", code="TOKEN_EXPIRED")
    except jwt.InvalidTokenError:
        raise UnauthorizedException("Invalid access token", code="INVALID_TOKEN")

    user_oid = to_object_id(payload.get("sub"))
    if user_oid is None:
        raise UnauthorizedException("Invalid token subject", code="INVALID_TOKEN")

    user = await db["users"].find_one({"_id": user_oid})
    if not user:
        raise UnauthorizedException("User account not found", code="INVALID_TOKEN")

    if int(user.get("token_version", 0)) != int(payload.get("ver", -1)):
        raise UnauthorizedException("Session has been revoked. Please log in again.", code="TOKEN_REVOKED")

    if user.get("status") == UserAccountStatus.SUSPENDED.value:
        raise ForbiddenException("Your account has been suspended by administration.", code="ACCOUNT_SUSPENDED")

    if user.get("status") == UserAccountStatus.REJECTED.value:
        raise ForbiddenException("Your account registration was rejected.", code="ACCOUNT_REJECTED")

    return user


def require_roles(*allowed_roles: UserRole):
    allowed = {r.value for r in allowed_roles}

    async def role_checker(current_user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
        if current_user.get("role") not in allowed:
            raise ForbiddenException("Insufficient role permissions")
        if not current_user.get("email_verified", False):
            raise ForbiddenException("Please verify your email address before accessing this resource.", code="EMAIL_NOT_VERIFIED")
        return current_user

    return role_checker


async def require_active_student(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.STUDENT)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    if current_user.get("status") in (
        UserAccountStatus.PENDING_APPROVAL.value,
        UserAccountStatus.PENDING_ADMIN_APPROVAL.value,
        UserAccountStatus.EMAIL_VERIFICATION_PENDING.value,
    ):
        raise ForbiddenException(
            "Your student account requires administrator or faculty approval before accessing portal resources.",
            code="PENDING_ADMIN_APPROVAL",
        )
    student = await db["students"].find_one({"user_id": current_user["_id"]})
    if not student:
        raise ForbiddenException("Student profile not initialized")
    if student.get("application_status") == "suspended" or student.get("approval_status") == AccountApprovalStatus.SUSPENDED.value:
        raise ForbiddenException("Student account is suspended", code="ACCOUNT_SUSPENDED")
    if student.get("approval_status") == AccountApprovalStatus.REJECTED.value:
        raise ForbiddenException("Student registration was rejected", code="ACCOUNT_REJECTED")
    if student.get("approval_status") not in (None, AccountApprovalStatus.APPROVED.value):
        raise ForbiddenException(
            "Student registration approval is still pending.",
            code="PENDING_ADMIN_APPROVAL",
        )
    return {"user": current_user, "student": student}


async def require_approved_professor(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.PROFESSOR)),
    db: Any = Depends(get_database),
) -> Dict[str, Any]:
    professor = await db["professors"].find_one({"user_id": current_user["_id"]})
    if not professor:
        raise ForbiddenException("Professor profile not found")
    if professor.get("approval_status") != ProfessorApprovalStatus.APPROVED.value:
        raise ForbiddenException(
            "Professor account requires administrator approval before accessing academic records.",
            code="PROFESSOR_NOT_APPROVED",
        )
    assignments: List[Dict[str, Any]] = await db["professor_assignments"].find(
        {"professor_user_id": current_user["_id"], "is_active": True}
    ).to_list(length=100)
    return {"user": current_user, "professor": professor, "assignments": assignments}


async def require_admin(
    current_user: Dict[str, Any] = Depends(require_roles(UserRole.ADMIN)),
) -> Dict[str, Any]:
    if current_user.get("status") != UserAccountStatus.ACTIVE.value:
        raise ForbiddenException("Administrator account is not active")
    return current_user


def student_matches_assignments(student: Dict[str, Any], assignments: List[Dict[str, Any]]) -> bool:
    """Verify whether a student falls within at least one active professor assignment."""
    s_dept = (student.get("department_code") or "").upper()
    s_prog = (student.get("programme_code") or "").upper()
    s_year = int(student.get("current_academic_year") or 0)
    s_sec = (student.get("section_name") or "").upper()

    for asgn in assignments:
        if not asgn.get("is_active", True):
            continue
        if (asgn.get("department_code") or "").upper() != s_dept:
            continue
        if asgn.get("programme_code") and (asgn.get("programme_code") or "").upper() != s_prog:
            continue
        if asgn.get("academic_year") and int(asgn.get("academic_year")) != s_year:
            continue
        if asgn.get("section_name") and (asgn.get("section_name") or "").upper() != s_sec:
            continue
        return True
    return False
