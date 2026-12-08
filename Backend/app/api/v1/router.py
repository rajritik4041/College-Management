from fastapi import APIRouter

from app.api.v1 import (
    academic,
    admin,
    alumni,
    attendance,
    auth,
    calendar,
    certificates,
    curriculum,
    documents,
    examinations,
    grievances,
    helpdesk,
    id_cards,
    notices,
    notifications,
    placements,
    professors,
    reports,
    scholarships,
    students,
    system_ops,
    timetables,
)

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(students.router)
api_router.include_router(professors.router)
api_router.include_router(admin.router)
api_router.include_router(academic.router)
api_router.include_router(documents.router)
api_router.include_router(notifications.router)
api_router.include_router(notices.router)
api_router.include_router(calendar.router)
api_router.include_router(timetables.router)
api_router.include_router(attendance.router)
api_router.include_router(helpdesk.router)
api_router.include_router(id_cards.router)
api_router.include_router(reports.router)
api_router.include_router(examinations.router)
api_router.include_router(certificates.router)
api_router.include_router(curriculum.router)
api_router.include_router(scholarships.router)
api_router.include_router(placements.router)
api_router.include_router(alumni.router)
api_router.include_router(grievances.router)
api_router.include_router(system_ops.router)
