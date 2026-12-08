from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    APP_NAME: str = "MCAET Academic Record Management System"
    APP_ENV: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    FRONTEND_APP_URL: str = "http://localhost:8081"
    ALLOWED_ORIGINS: str = "http://localhost:8081,http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173"

    MONGODB_URL: str = "mongodb://localhost:27017"
    MONGODB_DATABASE: str = "mcaet_academic_records"

    JWT_SECRET_KEY: str = "change-me-in-production-use-at-least-64-characters-random-secret-key"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    ARGON2_TIME_COST: int = 3
    ARGON2_MEMORY_COST: int = 65536
    ARGON2_PARALLELISM: int = 2

    RESEND_API_KEY: str = ""
    RESEND_FROM_EMAIL: str = "noreply@mcaet-portal.example.com"
    RESEND_FROM_NAME: str = "MCAET Academic Portal"

    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""
    CLOUDINARY_SECURE: bool = True
    CLOUDINARY_FOLDER_PREFIX: str = "mcaet_records"

    ADMIN_INITIAL_EMAIL: str = ""
    ADMIN_INITIAL_PASSWORD: str = ""

    LOG_LEVEL: str = "INFO"
    RATE_LIMIT_LOGIN: str = "10/minute"
    RATE_LIMIT_OTP: str = "5/minute"
    RATE_LIMIT_DEFAULT: str = "120/minute"

    @field_validator("DEBUG", mode="before")
    @classmethod
    def enforce_debug_false_in_prod(cls, v: bool) -> bool:
        return bool(v)

    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]
        return origins or ["http://localhost:8081"]

    @property
    def resend_configured(self) -> bool:
        return bool(
            self.RESEND_API_KEY
            and not self.RESEND_API_KEY.startswith("re_replace_")
        )

    @property
    def cloudinary_configured(self) -> bool:
        return bool(
            self.CLOUDINARY_CLOUD_NAME
            and self.CLOUDINARY_API_KEY
            and self.CLOUDINARY_API_SECRET
            and not self.CLOUDINARY_CLOUD_NAME.startswith("replace-")
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()
