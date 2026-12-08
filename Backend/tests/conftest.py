import os
import re
from typing import Any, Dict, List

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

# Ensure deterministic test environment before importing app config
os.environ["APP_ENV"] = "test"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-mcaet-academic-portal-at-least-64-chars-long-12345"
os.environ["ADMIN_INITIAL_EMAIL"] = "admin@mcaet.test.edu.in"
os.environ["ADMIN_INITIAL_PASSWORD"] = "AdminStrong!123"
os.environ["RATE_LIMIT_LOGIN"] = "1000/minute"
os.environ["RATE_LIMIT_OTP"] = "1000/minute"
os.environ["RESEND_API_KEY"] = ""
os.environ["CLOUDINARY_CLOUD_NAME"] = ""
os.environ["CLOUDINARY_API_KEY"] = ""
os.environ["CLOUDINARY_API_SECRET"] = ""

from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.database.indexes import ensure_indexes
from app.database.mongodb import set_database_override
from app.database.seed import seed_institutional_config
from app.main import create_app
from app.services.email_service import set_test_email_hook
from tests.inmemory_mongo import InMemoryDatabase

get_settings.cache_clear()


class MailCapture:
    def __init__(self) -> None:
        self.messages: List[Dict[str, Any]] = []

    def hook(self, payload: Dict[str, Any]) -> None:
        self.messages.append(payload)

    def extract_latest_otp(self, to_email: str) -> str:
        for msg in reversed(self.messages):
            if to_email in msg["to"]:
                match = re.search(r">(\d{6})<", msg["html"])
                if match:
                    return match.group(1)
        raise AssertionError(f"No 6-digit OTP found for {to_email}")


@pytest_asyncio.fixture
async def test_ctx():
    db = InMemoryDatabase()
    set_database_override(db)
    await ensure_indexes(db)
    await seed_institutional_config(db)

    # Reset SlowAPI memory storage between tests
    if hasattr(limiter, "_storage") and hasattr(limiter._storage, "reset"):
        limiter._storage.reset()

    mail = MailCapture()
    set_test_email_hook(mail.hook)

    app = create_app(enable_lifespan=False)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield {"client": client, "db": db, "mail": mail}

    set_test_email_hook(None)
