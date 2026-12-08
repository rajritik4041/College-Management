from fastapi import APIRouter

from app.api.v1 import academic, admin, auth, documents, notifications, professors, reports, students

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(students.router)
api_router.include_router(professors.router)
api_router.include_router(admin.router)
api_router.include_router(academic.router)
api_router.include_router(documents.router)
api_router.include_router(notifications.router)
api_router.include_router(reports.router)
