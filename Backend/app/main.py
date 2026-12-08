from contextlib import asynccontextmanager
from typing import Any, Dict

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi.middleware import SlowAPIMiddleware

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging
from app.core.rate_limit import limiter
from app.database.indexes import ensure_indexes
from app.database.mongodb import close_mongo_connection, connect_to_mongo, get_database
from app.database.seed import seed_institutional_config

settings = get_settings()
logger = configure_logging(settings.LOG_LEVEL)


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongo()
    db = get_database()
    await ensure_indexes(db)
    await seed_institutional_config(db)
    logger.info("MCAET Academic Record Management Backend started (%s)", settings.APP_ENV)
    try:
        yield
    finally:
        await close_mongo_connection()


def create_app(*, enable_lifespan: bool = True) -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description=(
            "Production API for Mahamaya College of Agricultural Engineering & Technology (MCAET), "
            "Akbarpur, Ambedkar Nagar, U.P. — Student Academic Record Management System."
        ),
        docs_url="/docs" if not settings.is_production else None,
        redoc_url="/redoc" if not settings.is_production else None,
        lifespan=lifespan if enable_lifespan else None,
    )

    app.state.limiter = limiter

    @app.middleware("http")
    async def cors_safe_exception_middleware(request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as exc:
            logger.exception("Unhandled error on %s %s", request.method, request.url.path)
            return JSONResponse(
                status_code=500,
                content={
                    "success": False,
                    "error": {
                        "code": "INTERNAL_SERVER_ERROR",
                        "message": f"Server error ({type(exc).__name__}): {str(exc) if not settings.is_production else 'Check server logs.'}",
                    },
                },
            )

    app.add_middleware(SlowAPIMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "Accept"],
    )

    register_exception_handlers(app)
    app.include_router(api_router, prefix=settings.API_V1_PREFIX)

    @app.get("/", tags=["Health"])
    async def root_info() -> Dict[str, Any]:
        return {
            "service": settings.APP_NAME,
            "status": "running",
            "health": "/health",
            "api_prefix": settings.API_V1_PREFIX,
        }

    @app.get("/health", tags=["Health"])
    async def health_check() -> Dict[str, Any]:
        db_status = "unknown"
        try:
            db = get_database()
            await db.command("ping")
            db_status = "connected"
        except Exception:
            db_status = "disconnected"

        return {
            "status": "healthy" if db_status == "connected" else "degraded",
            "service": settings.APP_NAME,
            "environment": settings.APP_ENV,
            "database": db_status,
            "email_service": "configured" if settings.resend_configured else "unconfigured",
            "document_storage": "configured" if settings.cloudinary_configured else "unconfigured",
        }

    return app


app = create_app()
