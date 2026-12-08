import asyncio
import logging
from typing import Any, Dict, Set
from uuid import uuid4

import cloudinary
import cloudinary.uploader
import cloudinary.utils

from app.core.config import get_settings
from app.core.exceptions import AppException

logger = logging.getLogger("mcaet.cloudinary")

ALLOWED_IMAGE_MIMES: Set[str] = {"image/jpeg", "image/jpg", "image/png"}
ALLOWED_DOC_MIMES: Set[str] = {"application/pdf", "image/jpeg", "image/jpg", "image/png"}

PHOTO_DOC_TYPES: Set[str] = {"profile_photo", "professor_profile_photo", "college_logo"}
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


def _detect_magic_mime(content: bytes) -> str:
    if content.startswith(b"%PDF-"):
        return "application/pdf"
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    return "application/octet-stream"


class CloudinaryService:
    def _configure(self) -> None:
        settings = get_settings()
        cloudinary.config(
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            secure=settings.CLOUDINARY_SECURE,
        )

    def validate_file(self, document_type: str, content_type: str, data: bytes) -> str:
        if not data:
            raise AppException("Uploaded file is empty", status_code=400, code="EMPTY_FILE")
        if len(data) > MAX_FILE_SIZE_BYTES:
            raise AppException(
                "File exceeds maximum allowed size of 5 MB",
                status_code=413,
                code="FILE_TOO_LARGE",
            )

        normalized_mime = (content_type or "").lower().strip()
        if normalized_mime == "image/jpg":
            normalized_mime = "image/jpeg"

        allowed = ALLOWED_IMAGE_MIMES if document_type in PHOTO_DOC_TYPES else ALLOWED_DOC_MIMES
        if normalized_mime not in allowed:
            raise AppException(
                f"Unsupported file type '{normalized_mime}' for document type '{document_type}'",
                status_code=400,
                code="INVALID_FILE_TYPE",
            )

        detected_mime = _detect_magic_mime(data)
        if detected_mime not in allowed:
            raise AppException(
                "File content signature does not match an allowed PDF/JPG/PNG format",
                status_code=400,
                code="INVALID_FILE_SIGNATURE",
            )
        return detected_mime

    async def upload_authenticated_document(
        self,
        *,
        data: bytes,
        document_type: str,
        owner_user_id: str,
        mime_type: str,
    ) -> Dict[str, Any]:
        settings = get_settings()
        unique_id = str(uuid4())
        folder = f"{settings.CLOUDINARY_FOLDER_PREFIX}/{owner_user_id}/{document_type}"
        resource_type = "raw" if mime_type == "application/pdf" else "image"

        if not settings.cloudinary_configured:
            if settings.is_production:
                raise AppException(
                    "Document storage service is not configured in production",
                    status_code=503,
                    code="STORAGE_UNAVAILABLE",
                )
            # Development/test fallback reference when external Cloudinary secrets are not provided
            return {
                "unique_file_id": unique_id,
                "cloudinary_public_id": f"{folder}/{unique_id}",
                "cloudinary_resource_type": resource_type,
                "cloudinary_format": "pdf" if mime_type == "application/pdf" else mime_type.split("/")[-1],
                "cloudinary_version": "1",
                "access_mode": "authenticated",
                "storage_provider": "cloudinary_stub_dev",
            }

        self._configure()
        try:
            result = await asyncio.to_thread(
                cloudinary.uploader.upload,
                data,
                folder=folder,
                public_id=unique_id,
                resource_type=resource_type,
                type="authenticated",
                overwrite=False,
                use_filename=False,
                unique_filename=True,
            )
        except Exception as exc:
            logger.error("Cloudinary upload failed: %s", str(exc))
            raise AppException(
                f"Cloudinary upload failed: {exc}",
                status_code=502,
                code="STORAGE_UPLOAD_FAILED",
            )
        return {
            "unique_file_id": unique_id,
            "cloudinary_public_id": result["public_id"],
            "cloudinary_resource_type": result.get("resource_type", resource_type),
            "cloudinary_format": result.get("format", ""),
            "cloudinary_version": str(result.get("version", "")),
            "access_mode": "authenticated",
            "storage_provider": "cloudinary",
        }

    def generate_signed_access_url(self, doc: Dict[str, Any], expires_in_seconds: int = 300) -> str:
        settings = get_settings()
        public_id = doc["cloudinary_public_id"]
        resource_type = doc.get("cloudinary_resource_type", "image")
        fmt = doc.get("cloudinary_format")

        if not settings.cloudinary_configured:
            return f"https://res.cloudinary.com/demo/{resource_type}/authenticated/{public_id}"

        self._configure()
        import time

        expires_at = int(time.time()) + expires_in_seconds
        url, _ = cloudinary.utils.cloudinary_url(
            public_id,
            resource_type=resource_type,
            type="authenticated",
            format=fmt or None,
            sign_url=True,
            secure=settings.CLOUDINARY_SECURE,
            expires_at=expires_at,
        )
        return url


cloudinary_service = CloudinaryService()
