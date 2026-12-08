import logging
import re
import sys
from typing import Any, Dict

SENSITIVE_KEYS = {
    "password",
    "confirm_password",
    "current_password",
    "new_password",
    "password_hash",
    "token",
    "access_token",
    "refresh_token",
    "otp",
    "otp_hash",
    "secret",
    "api_key",
    "authorization",
    "jwt_secret_key",
}

EMAIL_RE = re.compile(r"([a-zA-Z0-9_.+-]{1,3})[a-zA-Z0-9_.+-]*(@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+)")


def mask_email(email: str) -> str:
    return EMAIL_RE.sub(r"\1***\2", email)


def sanitize_dict(data: Dict[str, Any]) -> Dict[str, Any]:
    """Recursively mask sensitive keys before logging or auditing."""
    sanitized: Dict[str, Any] = {}
    for key, value in data.items():
        lowered = key.lower()
        if lowered in SENSITIVE_KEYS or any(s in lowered for s in ("password", "token", "secret", "otp")):
            sanitized[key] = "***REDACTED***"
        elif isinstance(value, dict):
            sanitized[key] = sanitize_dict(value)
        elif isinstance(value, list):
            sanitized[key] = [sanitize_dict(item) if isinstance(item, dict) else item for item in value]
        else:
            sanitized[key] = value
    return sanitized


class SensitiveDataFilter(logging.Filter):
    """Logging filter that strips accidental bearer tokens or passwords from log records."""

    BEARER_RE = re.compile(r"Bearer\s+[A-Za-z0-9\-_\.]+", re.IGNORECASE)

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = self.BEARER_RE.sub("Bearer ***REDACTED***", record.msg)
        return True


def configure_logging(level_name: str = "INFO") -> logging.Logger:
    level = getattr(logging, level_name.upper(), logging.INFO)
    handler = logging.StreamHandler(sys.stdout)
    handler.setLevel(level)
    handler.addFilter(SensitiveDataFilter())
    formatter = logging.Formatter(
        fmt="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%SZ",
    )
    handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.setLevel(level)
    root_logger.handlers.clear()
    root_logger.addHandler(handler)

    # Quiet noisy third-party loggers in production
    logging.getLogger("pymongo").setLevel(logging.WARNING)
    logging.getLogger("httpx").setLevel(logging.WARNING)

    return logging.getLogger("mcaet")
