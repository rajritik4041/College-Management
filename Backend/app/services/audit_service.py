from typing import Any, Dict, Optional

from app.core.logging import sanitize_dict
from app.core.security import utc_now
from app.utils.mongo import to_object_id


async def log_audit_event(
    db: Any,
    *,
    actor_user_id: Optional[str],
    actor_role: str,
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    status: str = "success",
) -> None:
    actor_oid = to_object_id(actor_user_id) if actor_user_id else None
    safe_details = sanitize_dict(details or {})
    await db["audit_logs"].insert_one(
        {
            "actor_user_id": actor_oid,
            "actor_role": actor_role,
            "action": action,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "details": safe_details,
            "ip_address": ip_address,
            "user_agent": (user_agent or "")[:200],
            "status": status,
            "created_at": utc_now(),
        }
    )


async def record_approval_history(
    db: Any,
    *,
    entity_type: str,
    entity_id: str,
    from_status: str,
    to_status: str,
    actor_user_id: str,
    actor_role: str,
    remarks: str = "",
) -> None:
    await db["approval_history"].insert_one(
        {
            "entity_type": entity_type,
            "entity_id": entity_id,
            "from_status": from_status,
            "to_status": to_status,
            "actor_user_id": to_object_id(actor_user_id),
            "actor_role": actor_role,
            "remarks": remarks,
            "created_at": utc_now(),
        }
    )
