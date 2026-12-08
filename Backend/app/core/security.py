import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional, Tuple
from uuid import uuid4

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import get_settings


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def get_password_hasher() -> PasswordHasher:
    settings = get_settings()
    return PasswordHasher(
        time_cost=settings.ARGON2_TIME_COST,
        memory_cost=settings.ARGON2_MEMORY_COST,
        parallelism=settings.ARGON2_PARALLELISM,
    )


def hash_password(plain_password: str) -> str:
    return get_password_hasher().hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return get_password_hasher().verify(password_hash, plain_password)
    except VerifyMismatchError:
        return False
    except Exception:
        return False


def hash_token(raw_token: str) -> str:
    """Hash opaque tokens or OTPs with SHA-256 before storing in MongoDB."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def constant_time_equals(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode("utf-8"), b.encode("utf-8"))


def generate_otp(length: int = 6) -> str:
    digits = "0123456789"
    return "".join(secrets.choice(digits) for _ in range(length))


def generate_secure_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def create_access_token(
    subject: str,
    role: str,
    token_version: int = 0,
    extra_claims: Optional[Dict[str, Any]] = None,
) -> Tuple[str, int]:
    settings = get_settings()
    now = utc_now()
    expires_delta = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    exp = now + expires_delta
    payload: Dict[str, Any] = {
        "sub": subject,
        "role": role,
        "ver": token_version,
        "type": "access",
        "jti": str(uuid4()),
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    if extra_claims:
        payload.update(extra_claims)
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, int(expires_delta.total_seconds())


def create_refresh_token(
    subject: str,
    role: str,
    token_version: int = 0,
    family_id: Optional[str] = None,
) -> Tuple[str, str, str, datetime]:
    settings = get_settings()
    now = utc_now()
    exp = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    jti = str(uuid4())
    fam = family_id or str(uuid4())
    payload = {
        "sub": subject,
        "role": role,
        "ver": token_version,
        "type": "refresh",
        "jti": jti,
        "fam": fam,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return token, jti, fam, exp


def decode_jwt_token(token: str, expected_type: str = "access") -> Dict[str, Any]:
    settings = get_settings()
    payload = jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options={"require": ["exp", "sub", "type", "jti"]},
    )
    if payload.get("type") != expected_type:
        raise jwt.InvalidTokenError("Invalid token type")
    return payload
