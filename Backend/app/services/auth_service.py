from datetime import timedelta
from typing import Any, Dict, Optional

import jwt

from app.core.config import get_settings
from app.core.exceptions import (
    AppException,
    ConflictException,
    ForbiddenException,
    NotFoundException,
    UnauthorizedException,
)
from app.core.security import (
    constant_time_equals,
    create_access_token,
    create_refresh_token,
    decode_jwt_token,
    generate_otp,
    generate_secure_token,
    hash_password,
    hash_token,
    utc_now,
    verify_password,
)
from app.models.enums import (
    AccountApprovalStatus,
    ApplicationStatus,
    NotificationCategory,
    ProfessorApprovalStatus,
    UserAccountStatus,
    UserRole,
)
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
from app.services.audit_service import log_audit_event
from app.services.email_service import email_service
from app.services.notification_service import create_notification, notify_admins
from app.utils.mongo import serialize_doc, to_object_id


class AuthService:
    async def register_student(
        self,
        db: Any,
        payload: StudentRegisterRequest,
        *,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Dict[str, Any]:
        # Verify department & programme exist and are active
        dept = await db["departments"].find_one({"code": payload.department_code, "is_active": True})
        if not dept:
            raise AppException("Selected department is invalid or inactive", status_code=400, code="INVALID_DEPARTMENT")

        prog = await db["programmes"].find_one({"code": payload.programme_code, "is_active": True})
        if not prog:
            raise AppException("Selected programme is invalid or inactive", status_code=400, code="INVALID_PROGRAMME")

        if prog["level"] != "PHD" and (payload.current_semester < 1 or payload.current_semester > prog["total_semesters"]):
            raise AppException(
                f"Current semester must be between 1 and {prog['total_semesters']} for {prog['name']}",
                status_code=400,
                code="INVALID_SEMESTER",
            )

        existing_email = await db["users"].find_one({"email": payload.email})
        if existing_email:
            raise ConflictException("An account with this email address already exists", code="DUPLICATE_EMAIL")

        existing_enrollment = await db["students"].find_one({"enrollment_number": payload.enrollment_number})
        if existing_enrollment:
            raise ConflictException("This enrollment number is already registered", code="DUPLICATE_ENROLLMENT")

        now = utc_now()
        user_doc = {
            "email": payload.email,
            "full_name": payload.full_name.strip(),
            "password_hash": hash_password(payload.password),
            "role": UserRole.STUDENT.value,  # Server-enforced; never client-selected admin
            "status": UserAccountStatus.EMAIL_VERIFICATION_PENDING.value,
            "email_verified": False,
            "token_version": 0,
            "last_login_at": None,
            "created_at": now,
            "updated_at": now,
        }
        user_res = await db["users"].insert_one(user_doc)
        user_id = user_res.inserted_id

        # Derive current academic year from semester
        computed_year = 1 if prog["level"] == "PHD" else max(1, (payload.current_semester + 1) // 2)
        current_session = await db["academic_sessions"].find_one({"is_current": True})
        session_name = current_session["name"] if current_session else f"{payload.admission_year}-{str(payload.admission_year + 1)[-2:]}"

        student_doc = {
            "user_id": user_id,
            "full_name": payload.full_name.strip(),
            "email": payload.email,
            "enrollment_number": payload.enrollment_number,
            "registration_number": None,
            "department_code": payload.department_code,
            "programme_code": payload.programme_code,
            "programme_level": prog["level"],
            "admission_year": payload.admission_year,
            "academic_session": session_name,
            "current_academic_year": computed_year,
            "current_semester": payload.current_semester,
            "section_name": payload.section_name,
            "approval_status": AccountApprovalStatus.EMAIL_VERIFICATION_PENDING.value,
            "application_status": ApplicationStatus.EMAIL_VERIFICATION_PENDING.value,
            "personal_info": {
                "full_name": payload.full_name.strip(),
                "email": payload.email,
            },
            "admission_info": {
                "enrollment_number": payload.enrollment_number,
                "department_code": payload.department_code,
                "programme_code": payload.programme_code,
                "admission_year": payload.admission_year,
                "academic_session": session_name,
                "current_academic_year": computed_year,
                "current_semester": payload.current_semester,
                "section_name": payload.section_name,
            },
            "tenth_info": None,
            "twelfth_info": None,
            "phd_profile": {} if prog["level"] == "PHD" else None,
            "verification_summary": {
                "personal": "pending",
                "admission": "pending",
                "tenth": "pending",
                "twelfth": "pending",
                "qualifications": "pending",
                "semesters": "pending",
                "phd_profile": "pending" if prog["level"] == "PHD" else "not_applicable",
            },
            "professor_remarks": None,
            "admin_remarks": None,
            "submitted_at": None,
            "professor_reviewed_at": None,
            "professor_reviewed_by": None,
            "admin_reviewed_at": None,
            "admin_reviewed_by": None,
            "created_at": now,
            "updated_at": now,
        }
        student_res = await db["students"].insert_one(student_doc)

        await self._issue_and_send_email_verification(db, user_id, payload.email, payload.full_name.strip())
        await email_service.send_welcome_email(payload.email, payload.full_name.strip(), "student")

        await log_audit_event(
            db,
            actor_user_id=str(user_id),
            actor_role=UserRole.STUDENT.value,
            action="student_registered",
            resource_type="student",
            resource_id=str(student_res.inserted_id),
            details={"enrollment_number": payload.enrollment_number, "department": payload.department_code},
            ip_address=ip_address,
            user_agent=user_agent,
        )

        return {
            "user_id": str(user_id),
            "student_id": str(student_res.inserted_id),
            "email": payload.email,
            "enrollment_number": payload.enrollment_number,
            "status": ApplicationStatus.EMAIL_VERIFICATION_PENDING.value,
            "message": "Registration successful. Please verify your email address using the OTP sent to your inbox.",
        }

    async def register_professor(
        self,
        db: Any,
        payload: ProfessorRegisterRequest,
        *,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Dict[str, Any]:
        dept = await db["departments"].find_one({"code": payload.department_code, "is_active": True})
        if not dept:
            raise AppException("Selected department is invalid or inactive", status_code=400, code="INVALID_DEPARTMENT")

        if await db["users"].find_one({"email": payload.official_email}):
            raise ConflictException("An account with this email address already exists", code="DUPLICATE_EMAIL")

        if await db["professors"].find_one({"employee_id": payload.employee_id}):
            raise ConflictException("A professor with this employee ID is already registered", code="DUPLICATE_EMPLOYEE_ID")

        now = utc_now()
        user_doc = {
            "email": payload.official_email,
            "full_name": payload.full_name.strip(),
            "password_hash": hash_password(payload.password),
            "role": UserRole.PROFESSOR.value,  # Server-enforced
            "status": UserAccountStatus.EMAIL_VERIFICATION_PENDING.value,
            "email_verified": False,
            "token_version": 0,
            "last_login_at": None,
            "created_at": now,
            "updated_at": now,
        }
        user_res = await db["users"].insert_one(user_doc)
        user_id = user_res.inserted_id

        prof_doc = {
            "user_id": user_id,
            "full_name": payload.full_name.strip(),
            "official_email": payload.official_email,
            "employee_id": payload.employee_id,
            "designation": payload.designation.strip(),
            "department_code": payload.department_code,
            "mobile_number": payload.mobile_number.strip(),
            "profile_photo_doc_id": None,
            "authorization_details": payload.authorization_details or "",
            "approval_status": ProfessorApprovalStatus.PENDING.value,
            "rejection_reason": None,
            "approved_by": None,
            "approved_at": None,
            "created_at": now,
            "updated_at": now,
        }
        prof_res = await db["professors"].insert_one(prof_doc)

        await self._issue_and_send_email_verification(db, user_id, payload.official_email, payload.full_name.strip())
        await email_service.send_professor_registration_confirmation(
            payload.official_email, payload.full_name.strip(), payload.employee_id, payload.department_code
        )
        await notify_admins(
            db,
            title="New Faculty Registration Pending Approval",
            message=f"{payload.full_name.strip()} ({payload.employee_id}, {payload.department_code}) registered and requires approval.",
            category=NotificationCategory.REGISTRATION,
            related_entity_type="professor",
            related_entity_id=str(prof_res.inserted_id),
        )
        await log_audit_event(
            db,
            actor_user_id=str(user_id),
            actor_role=UserRole.PROFESSOR.value,
            action="professor_registered",
            resource_type="professor",
            resource_id=str(prof_res.inserted_id),
            details={"employee_id": payload.employee_id, "department_code": payload.department_code},
            ip_address=ip_address,
            user_agent=user_agent,
        )

        return {
            "user_id": str(user_id),
            "professor_id": str(prof_res.inserted_id),
            "email": payload.official_email,
            "employee_id": payload.employee_id,
            "approval_status": ProfessorApprovalStatus.PENDING.value,
            "message": "Faculty registration received. Verify your email and wait for administrator approval.",
        }

    async def _issue_and_send_email_verification(self, db: Any, user_id: Any, email: str, full_name: str) -> None:
        settings = get_settings()
        otp = generate_otp(6)
        raw_token = generate_secure_token(32)
        now = utc_now()
        await db["email_verification_tokens"].update_many(
            {"user_id": user_id, "used": False},
            {"$set": {"used": True}},
        )
        await db["email_verification_tokens"].insert_one(
            {
                "user_id": user_id,
                "email": email,
                "otp_hash": hash_token(otp),
                "token_hash": hash_token(raw_token),
                "attempts": 0,
                "used": False,
                "expires_at": now + timedelta(minutes=15),
                "created_at": now,
            }
        )
        verify_url = f"{settings.FRONTEND_APP_URL}/verify-email?email={email}&token={raw_token}"
        await email_service.send_email_verification(email, full_name, otp, verify_url)

    async def verify_email(
        self,
        db: Any,
        payload: VerifyEmailRequest,
        *,
        ip_address: Optional[str] = None,
    ) -> Dict[str, Any]:
        user = await db["users"].find_one({"email": payload.email})
        if not user:
            raise NotFoundException("Account not found for this email")

        if user.get("email_verified"):
            return {"verified": True, "message": "Email is already verified"}

        record = await db["email_verification_tokens"].find_one(
            {"user_id": user["_id"], "used": False},
            sort=[("created_at", -1)],
        )
        if not record:
            raise AppException("No active verification request found. Please request a new code.", status_code=400, code="VERIFICATION_EXPIRED")

        expires_at = record["expires_at"]
        if expires_at.tzinfo is None:
            from datetime import timezone
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < utc_now():
            raise AppException("Verification code has expired. Please request a new one.", status_code=400, code="VERIFICATION_EXPIRED")

        if record.get("attempts", 0) >= 5:
            raise AppException("Maximum verification attempts exceeded. Please request a new code.", status_code=429, code="TOO_MANY_ATTEMPTS")

        matched = False
        if payload.otp and constant_time_equals(hash_token(payload.otp), record["otp_hash"]):
            matched = True
        elif payload.token and constant_time_equals(hash_token(payload.token), record["token_hash"]):
            matched = True

        if not matched:
            await db["email_verification_tokens"].update_one(
                {"_id": record["_id"]},
                {"$inc": {"attempts": 1}},
            )
            raise AppException("Invalid verification code", status_code=400, code="INVALID_OTP")

        now = utc_now()
        await db["email_verification_tokens"].update_one({"_id": record["_id"]}, {"$set": {"used": True}})

        new_user_status = UserAccountStatus.PENDING_ADMIN_APPROVAL.value
        await db["users"].update_one(
            {"_id": user["_id"]},
            {"$set": {"email_verified": True, "status": new_user_status, "updated_at": now}},
        )

        if user["role"] == UserRole.STUDENT.value:
            student = await db["students"].find_one({"user_id": user["_id"]})
            if student:
                await db["students"].update_one(
                    {"_id": student["_id"]},
                    {
                        "$set": {
                            "approval_status": AccountApprovalStatus.PENDING_ADMIN_APPROVAL.value,
                            "application_status": (
                                ApplicationStatus.PROFILE_INCOMPLETE.value
                                if student.get("application_status") == ApplicationStatus.EMAIL_VERIFICATION_PENDING.value
                                else student.get("application_status")
                            ),
                            "updated_at": now,
                        }
                    },
                )
                await email_service.send_student_registration_confirmation(
                    user["email"], user["full_name"], student["enrollment_number"]
                )
                await notify_admins(
                    db,
                    title="New Student Registration Pending Approval",
                    message=f"{user['full_name']} ({student['enrollment_number']}, {student['department_code']}) verified email and awaits approval.",
                    category=NotificationCategory.REGISTRATION,
                    related_entity_type="student",
                    related_entity_id=str(student["_id"]),
                )
                # Also notify assigned faculty for that department/programme/year/section
                assignments = await db["professor_assignments"].find(
                    {"department_code": student["department_code"], "is_active": True}
                ).to_list(length=50)
                for asgn in assignments:
                    if asgn.get("programme_code") and asgn["programme_code"] != student["programme_code"]:
                        continue
                    if asgn.get("academic_year") and int(asgn["academic_year"]) != int(student["current_academic_year"]):
                        continue
                    if asgn.get("section_name") and asgn["section_name"] != student["section_name"]:
                        continue
                    await create_notification(
                        db,
                        user_id=asgn["professor_user_id"],
                        title="Student Registration Pending Approval",
                        message=f"{user['full_name']} ({student['enrollment_number']}) verified email and awaits approval.",
                        category=NotificationCategory.REGISTRATION,
                        related_entity_type="student",
                        related_entity_id=str(student["_id"]),
                    )

        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user["role"],
            action="email_verified",
            resource_type="user",
            resource_id=str(user["_id"]),
            ip_address=ip_address,
        )
        return {"verified": True, "message": "Email verified successfully"}

    async def resend_verification(self, db: Any, payload: ResendVerificationRequest) -> Dict[str, Any]:
        user = await db["users"].find_one({"email": payload.email})
        if user and not user.get("email_verified"):
            await self._issue_and_send_email_verification(db, user["_id"], user["email"], user["full_name"])
        return {"message": "If an unverified account exists for this email, a new verification code has been sent."}

    async def login(
        self,
        db: Any,
        payload: LoginRequest,
        *,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> Dict[str, Any]:
        user = await db["users"].find_one({"email": payload.email})
        if not user or not verify_password(payload.password, user["password_hash"]):
            await log_audit_event(
                db,
                actor_user_id=str(user["_id"]) if user else None,
                actor_role=user["role"] if user else "anonymous",
                action="login_failed",
                resource_type="auth",
                details={"email": payload.email},
                ip_address=ip_address,
                user_agent=user_agent,
                status="failure",
            )
            raise UnauthorizedException("Invalid email or password", code="INVALID_CREDENTIALS")

        if not user.get("email_verified"):
            raise ForbiddenException(
                "Email address is not verified yet. Please verify your email first.",
                code="EMAIL_NOT_VERIFIED",
            )

        if user["status"] == UserAccountStatus.SUSPENDED.value:
            raise ForbiddenException("Your account has been suspended by administration.", code="ACCOUNT_SUSPENDED")

        if user["status"] == UserAccountStatus.REJECTED.value:
            raise ForbiddenException("Your registration was rejected by administration.", code="ACCOUNT_REJECTED")

        if user["role"] == UserRole.PROFESSOR.value:
            prof = await db["professors"].find_one({"user_id": user["_id"]})
            if not prof or prof.get("approval_status") != ProfessorApprovalStatus.APPROVED.value:
                if prof and prof.get("approval_status") == ProfessorApprovalStatus.REJECTED.value:
                    raise ForbiddenException(
                        f"Your faculty registration was rejected: {prof.get('rejection_reason') or 'Contact Admin'}. You may resubmit corrected details.",
                        code="ACCOUNT_REJECTED",
                    )
                raise ForbiddenException(
                    "Your faculty account is pending administrator approval.",
                    code="PROFESSOR_APPROVAL_PENDING",
                )

        if user["role"] == UserRole.STUDENT.value:
            student = await db["students"].find_one({"user_id": user["_id"]})
            if not student:
                raise ForbiddenException("Student profile not found", code="STUDENT_NOT_FOUND")
            s_approval = student.get("approval_status")
            if s_approval == AccountApprovalStatus.REJECTED.value:
                raise ForbiddenException(
                    f"Your student registration was rejected: {student.get('admin_remarks') or student.get('professor_remarks') or 'Contact administration.'}",
                    code="ACCOUNT_REJECTED",
                )
            if s_approval == AccountApprovalStatus.SUSPENDED.value:
                raise ForbiddenException("Your student account has been suspended.", code="ACCOUNT_SUSPENDED")
            if s_approval != AccountApprovalStatus.APPROVED.value:
                raise ForbiddenException(
                    "Your student registration is pending administrator or faculty approval before login.",
                    code="PENDING_ADMIN_APPROVAL",
                )

        now = utc_now()
        token_version = int(user.get("token_version", 0))
        access_token, expires_in = create_access_token(
            subject=str(user["_id"]),
            role=user["role"],
            token_version=token_version,
        )
        refresh_token, jti, family_id, refresh_exp = create_refresh_token(
            subject=str(user["_id"]),
            role=user["role"],
            token_version=token_version,
        )

        await db["refresh_tokens"].insert_one(
            {
                "user_id": user["_id"],
                "jti": jti,
                "token_hash": hash_token(refresh_token),
                "family_id": family_id,
                "expires_at": refresh_exp,
                "revoked": False,
                "replaced_by_jti": None,
                "created_at": now,
            }
        )
        await db["users"].update_one({"_id": user["_id"]}, {"$set": {"last_login_at": now, "updated_at": now}})

        profile_meta: Dict[str, Any] = {}
        if user["role"] == UserRole.STUDENT.value:
            student = await db["students"].find_one({"user_id": user["_id"]})
            if student:
                profile_meta = {
                    "student_id": str(student["_id"]),
                    "enrollment_number": student["enrollment_number"],
                    "department_code": student["department_code"],
                    "programme_code": student["programme_code"],
                    "programme_level": student.get("programme_level"),
                    "approval_status": student.get("approval_status"),
                    "application_status": student["application_status"],
                }
        elif user["role"] == UserRole.PROFESSOR.value:
            prof = await db["professors"].find_one({"user_id": user["_id"]})
            if prof:
                profile_meta = {
                    "professor_id": str(prof["_id"]),
                    "employee_id": prof["employee_id"],
                    "department_code": prof["department_code"],
                    "designation": prof["designation"],
                    "approval_status": prof["approval_status"],
                }

        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user["role"],
            action="login_success",
            resource_type="auth",
            ip_address=ip_address,
            user_agent=user_agent,
        )

        return {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "expires_in": expires_in,
            "user": {
                "id": str(user["_id"]),
                "email": user["email"],
                "full_name": user["full_name"],
                "role": user["role"],
                "status": user["status"],
                "email_verified": user["email_verified"],
                **profile_meta,
            },
        }

    async def refresh_tokens(
        self,
        db: Any,
        payload: RefreshTokenRequest,
        *,
        ip_address: Optional[str] = None,
    ) -> Dict[str, Any]:
        try:
            decoded = decode_jwt_token(payload.refresh_token, expected_type="refresh")
        except jwt.ExpiredSignatureError:
            raise UnauthorizedException("Refresh token expired", code="REFRESH_EXPIRED")
        except jwt.InvalidTokenError:
            raise UnauthorizedException("Invalid refresh token", code="INVALID_REFRESH")

        user_oid = to_object_id(decoded.get("sub"))
        jti = decoded.get("jti")
        if user_oid is None or not jti:
            raise UnauthorizedException("Invalid refresh token", code="INVALID_REFRESH")

        token_doc = await db["refresh_tokens"].find_one({"jti": jti})
        if not token_doc:
            raise UnauthorizedException("Refresh token not recognized", code="INVALID_REFRESH")

        user = await db["users"].find_one({"_id": user_oid})
        if not user or int(user.get("token_version", 0)) != int(decoded.get("ver", -1)):
            raise UnauthorizedException("Session revoked", code="TOKEN_REVOKED")

        # Refresh token reuse detection
        if token_doc.get("revoked"):
            await db["refresh_tokens"].update_many(
                {"user_id": user_oid, "family_id": token_doc["family_id"]},
                {"$set": {"revoked": True}},
            )
            await db["users"].update_one({"_id": user_oid}, {"$inc": {"token_version": 1}})
            await email_service.send_security_notification(
                user["email"],
                user["full_name"],
                "Suspicious refresh token reuse detected; active sessions were terminated.",
            )
            await log_audit_event(
                db,
                actor_user_id=str(user_oid),
                actor_role=user["role"],
                action="refresh_token_reuse_detected",
                resource_type="auth",
                ip_address=ip_address,
                status="failure",
            )
            raise UnauthorizedException("Refresh token reuse detected. Please log in again.", code="TOKEN_REUSE")

        if not constant_time_equals(hash_token(payload.refresh_token), token_doc["token_hash"]):
            raise UnauthorizedException("Invalid refresh token signature", code="INVALID_REFRESH")

        new_access, expires_in = create_access_token(
            subject=str(user["_id"]),
            role=user["role"],
            token_version=int(user.get("token_version", 0)),
        )
        new_refresh, new_jti, fam_id, new_exp = create_refresh_token(
            subject=str(user["_id"]),
            role=user["role"],
            token_version=int(user.get("token_version", 0)),
            family_id=token_doc["family_id"],
        )

        await db["refresh_tokens"].update_one(
            {"_id": token_doc["_id"]},
            {"$set": {"revoked": True, "replaced_by_jti": new_jti}},
        )
        await db["refresh_tokens"].insert_one(
            {
                "user_id": user["_id"],
                "jti": new_jti,
                "token_hash": hash_token(new_refresh),
                "family_id": fam_id,
                "expires_at": new_exp,
                "revoked": False,
                "replaced_by_jti": None,
                "created_at": utc_now(),
            }
        )

        return {
            "access_token": new_access,
            "refresh_token": new_refresh,
            "token_type": "bearer",
            "expires_in": expires_in,
        }

    async def logout(self, db: Any, user: Dict[str, Any], payload: LogoutRequest) -> Dict[str, Any]:
        if payload.revoke_all:
            await db["users"].update_one({"_id": user["_id"]}, {"$inc": {"token_version": 1}})
            await db["refresh_tokens"].update_many({"user_id": user["_id"]}, {"$set": {"revoked": True}})
        elif payload.refresh_token:
            try:
                decoded = decode_jwt_token(payload.refresh_token, expected_type="refresh")
                if decoded.get("sub") == str(user["_id"]):
                    await db["refresh_tokens"].update_many(
                        {"user_id": user["_id"], "family_id": decoded.get("fam")},
                        {"$set": {"revoked": True}},
                    )
            except jwt.InvalidTokenError:
                pass
            await db["users"].update_one({"_id": user["_id"]}, {"$inc": {"token_version": 1}})
        else:
            await db["users"].update_one({"_id": user["_id"]}, {"$inc": {"token_version": 1}})

        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user["role"],
            action="logout",
            resource_type="auth",
        )
        return {"message": "Logged out successfully"}

    async def forgot_password(self, db: Any, payload: ForgotPasswordRequest) -> Dict[str, Any]:
        settings = get_settings()
        user = await db["users"].find_one({"email": payload.email})
        if user:
            otp = generate_otp(6)
            raw_token = generate_secure_token(32)
            now = utc_now()
            await db["password_reset_tokens"].update_many({"user_id": user["_id"], "used": False}, {"$set": {"used": True}})
            await db["password_reset_tokens"].insert_one(
                {
                    "user_id": user["_id"],
                    "email": user["email"],
                    "otp_hash": hash_token(otp),
                    "token_hash": hash_token(raw_token),
                    "attempts": 0,
                    "used": False,
                    "expires_at": now + timedelta(minutes=15),
                    "created_at": now,
                }
            )
            reset_url = f"{settings.FRONTEND_APP_URL}/reset-password?email={user['email']}"
            await email_service.send_password_reset(user["email"], user["full_name"], otp, reset_url)

        return {"message": "If an account exists for that email, a password reset code has been sent."}

    async def reset_password(self, db: Any, payload: ResetPasswordRequest, *, ip_address: Optional[str] = None) -> Dict[str, Any]:
        user = await db["users"].find_one({"email": payload.email})
        if not user:
            raise AppException("Invalid reset code or email", status_code=400, code="INVALID_RESET_CODE")

        record = await db["password_reset_tokens"].find_one(
            {"user_id": user["_id"], "used": False},
            sort=[("created_at", -1)],
        )
        if not record:
            raise AppException("No active password reset request found", status_code=400, code="INVALID_RESET_CODE")

        expires_at = record["expires_at"]
        if expires_at.tzinfo is None:
            from datetime import timezone
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < utc_now():
            raise AppException("Password reset code has expired", status_code=400, code="RESET_EXPIRED")

        if record.get("attempts", 0) >= 5:
            raise AppException("Too many failed reset attempts. Request a new code.", status_code=429, code="TOO_MANY_ATTEMPTS")

        if not constant_time_equals(hash_token(payload.otp), record["otp_hash"]):
            await db["password_reset_tokens"].update_one({"_id": record["_id"]}, {"$inc": {"attempts": 1}})
            raise AppException("Invalid reset code", status_code=400, code="INVALID_RESET_CODE")

        now = utc_now()
        await db["password_reset_tokens"].update_one({"_id": record["_id"]}, {"$set": {"used": True}})
        await db["users"].update_one(
            {"_id": user["_id"]},
            {
                "$set": {"password_hash": hash_password(payload.new_password), "updated_at": now},
                "$inc": {"token_version": 1},
            },
        )
        await db["refresh_tokens"].update_many({"user_id": user["_id"]}, {"$set": {"revoked": True}})

        await email_service.send_security_notification(
            user["email"], user["full_name"], "Your password was successfully reset."
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role=user["role"],
            action="password_reset",
            resource_type="auth",
            ip_address=ip_address,
        )
        return {"message": "Password reset successful. Please log in with your new password."}

    async def get_account_status(self, db: Any, user: Dict[str, Any]) -> Dict[str, Any]:
        base = serialize_doc(
            {
                "_id": user["_id"],
                "email": user["email"],
                "full_name": user["full_name"],
                "role": user["role"],
                "status": user["status"],
                "email_verified": user["email_verified"],
            }
        )
        if user["role"] == UserRole.STUDENT.value:
            student = await db["students"].find_one({"user_id": user["_id"]})
            if student:
                base["approval_status"] = student.get("approval_status")
                base["student_status"] = student.get("application_status")
                base["professor_remarks"] = student.get("professor_remarks")
                base["admin_remarks"] = student.get("admin_remarks")
        elif user["role"] == UserRole.PROFESSOR.value:
            prof = await db["professors"].find_one({"user_id": user["_id"]})
            if prof:
                base["professor_approval_status"] = prof.get("approval_status")
                base["rejection_reason"] = prof.get("rejection_reason")
        return base

    async def resubmit_professor_registration(
        self,
        db: Any,
        payload: ProfessorResubmitRequest,
        *,
        ip_address: Optional[str] = None,
    ) -> Dict[str, Any]:
        user = await db["users"].find_one({"email": payload.official_email, "role": UserRole.PROFESSOR.value})
        if not user or not verify_password(payload.password, user["password_hash"]):
            raise UnauthorizedException("Invalid email or password", code="INVALID_CREDENTIALS")
        prof = await db["professors"].find_one({"user_id": user["_id"]})
        if not prof:
            raise NotFoundException("Professor profile not found")
        if prof.get("approval_status") != ProfessorApprovalStatus.REJECTED.value:
            raise AppException("Only rejected faculty registrations can be resubmitted here", status_code=400, code="INVALID_STATE")
        dept = await db["departments"].find_one({"code": payload.department_code, "is_active": True})
        if not dept:
            raise AppException("Invalid or inactive department", status_code=400, code="INVALID_DEPARTMENT")

        now = utc_now()
        await db["users"].update_one(
            {"_id": user["_id"]},
            {
                "$set": {
                    "full_name": payload.full_name.strip(),
                    "status": UserAccountStatus.PENDING_ADMIN_APPROVAL.value if user.get("email_verified") else UserAccountStatus.EMAIL_VERIFICATION_PENDING.value,
                    "updated_at": now,
                }
            },
        )
        await db["professors"].update_one(
            {"_id": prof["_id"]},
            {
                "$set": {
                    "full_name": payload.full_name.strip(),
                    "designation": payload.designation.strip(),
                    "department_code": payload.department_code,
                    "mobile_number": payload.mobile_number.strip(),
                    "authorization_details": payload.authorization_details or "",
                    "approval_status": ProfessorApprovalStatus.PENDING.value,
                    "rejection_reason": None,
                    "updated_at": now,
                }
            },
        )
        await notify_admins(
            db,
            title="Faculty Registration Resubmitted",
            message=f"{payload.full_name.strip()} ({prof['employee_id']}) resubmitted registration for approval.",
            category=NotificationCategory.REGISTRATION,
            related_entity_type="professor",
            related_entity_id=str(prof["_id"]),
        )
        await log_audit_event(
            db,
            actor_user_id=str(user["_id"]),
            actor_role="professor",
            action="professor_resubmitted",
            resource_type="professor",
            resource_id=str(prof["_id"]),
            ip_address=ip_address,
        )
        return {"message": "Faculty registration resubmitted for administrator review.", "approval_status": "pending"}


auth_service = AuthService()
