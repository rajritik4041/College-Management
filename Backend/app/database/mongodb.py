import logging
from typing import Any, Optional

from pymongo import AsyncMongoClient

from app.core.config import get_settings

logger = logging.getLogger("mcaet.db")


class MongoManager:
    client: Optional[AsyncMongoClient] = None
    db: Optional[Any] = None


_mongo = MongoManager()


async def connect_to_mongo() -> None:
    settings = get_settings()
    if settings.MONGODB_URL.startswith("mongodb://localhost"):
        logger.warning(
            "Using default localhost MongoDB URL. Create Backend/.env with your MongoDB Atlas MONGODB_URL if running without local mongod."
        )
    logger.info("Connecting to MongoDB database '%s'", settings.MONGODB_DATABASE)
    _mongo.client = AsyncMongoClient(
        settings.MONGODB_URL,
        serverSelectionTimeoutMS=5000,
    )
    _mongo.db = _mongo.client[settings.MONGODB_DATABASE]
    await _mongo.db.command("ping")
    logger.info("MongoDB connection verified successfully")


async def close_mongo_connection() -> None:
    if _mongo.client is not None:
        await _mongo.client.close()
        _mongo.client = None
        _mongo.db = None
        logger.info("MongoDB connection closed")


def set_database_override(db: Any) -> None:
    """Used in automated tests to inject an async in-memory or test database."""
    _mongo.db = db


def get_database() -> Any:
    if _mongo.db is None:
        raise RuntimeError("Database connection has not been initialized")
    return _mongo.db
