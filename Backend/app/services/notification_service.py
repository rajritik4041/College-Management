from typing import Any, Dict, List, Optional

from app.core.security import utc_now
from app.models.enums import NotificationCategory, UserRole
from app.services.email_service import email_service
from app.utils.mongo import serialize_doc, serialize_list, to_object_id

DEFAULT_NOTIFICATION_PREFERENCES: Dict[str, Any] = {
    "in_app_enabled": True,
    "email_enabled": True,
    "categories": {
        "registration": True,
        "verification": True,
        "approval": True,
        "rejection": True,
        "correction": True,
        "notice": True,
        "academic_calendar": True,
        "attendance": True,
        "helpdesk": True,
        "security": True,
        "system": True,
    },
}


async def get_notification_preferences(db: Any, user_id: Any) -> Dict[str, Any]:
    uid = to_object_id(user_id)
    if uid is None:
        return dict(DEFAULT_NOTIFICATION_PREFERENCES)
    pref = await db["notification_preferences"].find_one({"user_id": uid})
    if not pref:
        return {
            "in_app_enabled": True,
            "email_enabled": True,
            "categories": dict(DEFAULT_NOTIFICATION_PREFERENCES["categories"]),
        }
    merged_cats = {**DEFAULT_NOTIFICATION_PREFERENCES["categories"], **(pref.get("categories") or {})}
    return {
        "in_app_enabled": bool(pref.get("in_app_enabled", True)),
        "email_enabled": bool(pref.get("email_enabled", True)),
        "categories": merged_cats,
    }


async def update_notification_preferences(db: Any, user_id: Any, payload: Dict[str, Any]) -> Dict[str, Any]:
    uid = to_object_id(user_id)
    if uid is None:
        return dict(DEFAULT_NOTIFICATION_PREFERENCES)
    existing = await get_notification_preferences(db, uid)
    in_app = bool(payload.get("in_app_enabled", existing["in_app_enabled"]))
    email_on = bool(payload.get("email_enabled", existing["email_enabled"]))
    categories = {**existing["categories"], **(payload.get("categories") or {})}
    await db["notification_preferences"].update_one(
        {"user_id": uid},
        {
            "$set": {
                "in_app_enabled": in_app,
                "email_enabled": email_on,
                "categories": categories,
                "updated_at": utc_now(),
            },
            "$setOnInsert": {"user_id": uid, "created_at": utc_now()},
        },
        upsert=True,
    )
    return await get_notification_preferences(db, uid)


async def create_notification(
    db: Any,
    *,
    user_id: Any,
    title: str,
    message: str,
    category: NotificationCategory,
    related_entity_type: Optional[str] = None,
    related_entity_id: Optional[str] = None,
    event_key: Optional[str] = None,
) -> bool:
    uid = to_object_id(user_id)
    if uid is None:
        return False

    if event_key:
        dup = await db["notifications"].find_one({"user_id": uid, "event_key": event_key})
        if dup:
            return False

    prefs = await get_notification_preferences(db, uid)
    if not prefs["in_app_enabled"] or not prefs["categories"].get(category.value, True):
        return False

    doc: Dict[str, Any] = {
        "user_id": uid,
        "title": title,
        "message": message,
        "category": category.value,
        "is_read": False,
        "related_entity_type": related_entity_type,
        "related_entity_id": related_entity_id,
        "created_at": utc_now(),
    }
    if event_key:
        doc["event_key"] = event_key
    await db["notifications"].insert_one(doc)
    return True


async def dispatch_notification(
    db: Any,
    *,
    user_id: Any,
    title: str,
    message: str,
    category: NotificationCategory,
    related_entity_type: Optional[str] = None,
    related_entity_id: Optional[str] = None,
    event_key: Optional[str] = None,
    send_email: bool = True,
    email_subtitle: str = "MCAET Institutional Notification",
) -> bool:
    """Create a deduplicated in-app notification and optionally dispatch email per preferences."""
    uid = to_object_id(user_id)
    if uid is None:
        return False

    if event_key:
        dup = await db["notifications"].find_one({"user_id": uid, "event_key": event_key})
        if dup:
            return False

    prefs = await get_notification_preferences(db, uid)
    cat_enabled = prefs["categories"].get(category.value, True)
    inserted = False

    if prefs["in_app_enabled"] and cat_enabled:
        doc: Dict[str, Any] = {
            "user_id": uid,
            "title": title,
            "message": message,
            "category": category.value,
            "is_read": False,
            "related_entity_type": related_entity_type,
            "related_entity_id": related_entity_id,
            "created_at": utc_now(),
        }
        if event_key:
            doc["event_key"] = event_key
        await db["notifications"].insert_one(doc)
        inserted = True

    if send_email and prefs["email_enabled"] and cat_enabled:
        user_doc = await db["users"].find_one({"_id": uid}, {"email": 1, "full_name": 1})
        if user_doc and user_doc.get("email"):
            await email_service.send_institutional_alert(
                user_doc["email"],
                user_doc.get("full_name", "User"),
                title,
                email_subtitle,
                message,
                template_name=f"notif_{category.value}",
            )

    return inserted


async def notify_admins(
    db: Any,
    *,
    title: str,
    message: str,
    category: NotificationCategory,
    related_entity_type: Optional[str] = None,
    related_entity_id: Optional[str] = None,
    event_key_prefix: Optional[str] = None,
) -> None:
    admins = await db["users"].find({"role": UserRole.ADMIN.value, "status": "active"}).to_list(length=50)
    for admin in admins:
        ev_key = f"{event_key_prefix}_{admin['_id']}" if event_key_prefix else None
        await create_notification(
            db,
            user_id=admin["_id"],
            title=title,
            message=message,
            category=category,
            related_entity_type=related_entity_type,
            related_entity_id=related_entity_id,
            event_key=ev_key,
        )


async def list_user_notifications(
    db: Any,
    user_id: Any,
    *,
    unread_only: bool = False,
    category: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
) -> Dict[str, Any]:
    uid = to_object_id(user_id)
    query: Dict[str, Any] = {"user_id": uid}
    if unread_only:
        query["is_read"] = False
    if category:
        query["category"] = category.strip().lower()
    total = await db["notifications"].count_documents(query)
    skip = (max(1, page) - 1) * limit
    cursor = db["notifications"].find(query).sort("created_at", -1).skip(skip).limit(limit)
    items: List[Dict[str, Any]] = await cursor.to_list(length=limit)
    unread_count = await db["notifications"].count_documents({"user_id": uid, "is_read": False})
    return {
        "items": serialize_list(items),
        "total": total,
        "unread_count": unread_count,
        "page": page,
        "limit": limit,
    }


async def mark_notification_read(db: Any, user_id: Any, notification_id: str) -> bool:
    uid = to_object_id(user_id)
    nid = to_object_id(notification_id)
    if uid is None or nid is None:
        return False
    res = await db["notifications"].update_one(
        {"_id": nid, "user_id": uid},
        {"$set": {"is_read": True, "read_at": utc_now()}},
    )
    return res.matched_count > 0


async def mark_all_notifications_read(db: Any, user_id: Any) -> int:
    uid = to_object_id(user_id)
    res = await db["notifications"].update_many(
        {"user_id": uid, "is_read": False},
        {"$set": {"is_read": True, "read_at": utc_now()}},
    )
    return res.modified_count
