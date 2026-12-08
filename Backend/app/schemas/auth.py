import re
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

PASSWORD_PATTERN = re.compile(r"^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$")


def _validate_strong_password(value: str) -> str:
    if not PASSWORD_PATTERN.match(value):
        raise ValueError(
            "Password must be 8-128 characters and include uppercase, lowercase, and a digit"
        )
    return value


class StudentRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    enrollment_number: str = Field(..., min_length=3, max_length=40)
    department_code: str = Field(..., min_length=2, max_length=20)
    programme_code: str = Field(..., min_length=2, max_length=30)
    admission_year: int = Field(..., ge=2000, le=2035)
    current_semester: int = Field(..., ge=0, le=8)
    section_name: str = Field(default="A", min_length=1, max_length=10)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("enrollment_number")
    @classmethod
    def normalize_enrollment(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("department_code", "programme_code", "section_name")
    @classmethod
    def normalize_codes(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        return _validate_strong_password(v)

    @model_validator(mode="after")
    def passwords_match(self) -> "StudentRegisterRequest":
        if self.password != self.confirm_password:
            raise ValueError("Password and confirm password do not match")
        return self


class ProfessorRegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    official_email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    employee_id: str = Field(..., min_length=2, max_length=40)
    designation: str = Field(..., min_length=2, max_length=100)
    department_code: str = Field(..., min_length=2, max_length=20)
    mobile_number: str = Field(..., min_length=10, max_length=15)
    authorization_details: Optional[str] = Field(default="", max_length=500)

    @field_validator("official_email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("employee_id", "department_code")
    @classmethod
    def normalize_upper(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("password")
    @classmethod
    def check_password(cls, v: str) -> str:
        return _validate_strong_password(v)

    @model_validator(mode="after")
    def passwords_match(self) -> "ProfessorRegisterRequest":
        if self.password != self.confirm_password:
            raise ValueError("Password and confirm password do not match")
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()


class VerifyEmailRequest(BaseModel):
    email: EmailStr
    otp: Optional[str] = Field(default=None, min_length=6, max_length=6)
    token: Optional[str] = Field(default=None, min_length=10, max_length=256)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @model_validator(mode="after")
    def ensure_otp_or_token(self) -> "VerifyEmailRequest":
        if not self.otp and not self.token:
            raise ValueError("Either OTP or verification token must be provided")
        return self


class ResendVerificationRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()


class RefreshTokenRequest(BaseModel):
    refresh_token: str = Field(..., min_length=20)


class LogoutRequest(BaseModel):
    refresh_token: Optional[str] = None
    revoke_all: bool = False


class ForgotPasswordRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    otp: str = Field(..., min_length=6, max_length=6)
    new_password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("new_password")
    @classmethod
    def check_password(cls, v: str) -> str:
        return _validate_strong_password(v)

    @model_validator(mode="after")
    def passwords_match(self) -> "ResetPasswordRequest":
        if self.new_password != self.confirm_password:
            raise ValueError("Passwords do not match")
        return self


class ProfessorResubmitRequest(BaseModel):
    official_email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=120)
    designation: str = Field(..., min_length=2, max_length=100)
    department_code: str = Field(..., min_length=2, max_length=20)
    mobile_number: str = Field(..., min_length=10, max_length=15)
    authorization_details: Optional[str] = Field(default="", max_length=500)

    @field_validator("official_email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("department_code")
    @classmethod
    def normalize_dept(cls, v: str) -> str:
        return v.strip().upper()
