from typing import Any, Dict, List, Optional

from app.core.security import utc_now
from app.models.enums import NotificationCategory, UserRole
from app.utils.mongo import serialize_list, to_object_id


async def create_notification(
    db: Any,
    *,
    user_id: Any,
    title: str,
    message: str,
    category: NotificationCategory,
    related_entity_type: Optional[str] = None,
    related_entity_id: Optional[str] = None,
) -> None:
    uid = to_object_id(user_id)
    if uid is None:
        return
    await db["notifications"].insert_one(
        {
            "user_id": uid,
            "title": title,
            "message": message,
            "category": category.value,
            "is_read": False,
            "related_entity_type": related_entity_type,
            "related_entity_id": related_entity_id,
            "created_at": utc_now(),
        }
    )


async def notify_admins(
    db: Any,
    *,
    title: str,
    message: str,
    category: NotificationCategory,
    related_entity_type: Optional[str] = None,
    related_entity_id: Optional[str] = None,
) -> None:
    admins = await db["users"].find({"role": UserRole.ADMIN.value, "status": "active"}).to_list(length=50)
    for admin in admins:
        await create_notification(
            db,
            user_id=admin["_id"],
            title=title,
            message=message,
            category=category,
            related_entity_type=related_entity_type,
            related_entity_id=related_entity_id,
        )


async def list_user_notifications(
    db: Any,
    user_id: Any,
    *,
    unread_only: bool = False,
    limit: int = 50,
) -> Dict[str, Any]:
    uid = to_object_id(user_id)
    query: Dict[str, Any] = {"user_id": uid}
    if unread_only:
        query["is_read"] = False
    cursor = db["notifications"].find(query).sort("created_at", -1).limit(limit)
    items: List[Dict[str, Any]] = await cursor.to_list(length=limit)
    unread_count = await db["notifications"].count_documents({"user_id": uid, "is_read": False})
    return {"items": serialize_list(items), "unread_count": unread_count}


async def mark_notification_read(db: Any, user_id: Any, notification_id: str) -> bool:
    uid = to_object_id(user_id)
    nid = to_object_id(notification_id)
    if uid is None or nid is None:
        return False
    res = await db["notifications"].update_one(
        {"_id": nid, "user_id": uid},
        {"$set": {"is_read": True}},
    )
    return res.matched_count > 0


async def mark_all_notifications_read(db: Any, user_id: Any) -> int:
    uid = to_object_id(user_id)
    res = await db["notifications"].update_many(
        {"user_id": uid, "is_read": False},
        {"$set": {"is_read": True}},
    )
    return res.modified_count
