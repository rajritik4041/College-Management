from datetime import datetime
from typing import Any, Dict, List, Optional

from bson import ObjectId


def to_object_id(value: Any) -> Optional[ObjectId]:
    if value is None:
        return None
    if isinstance(value, ObjectId):
        return value
    if isinstance(value, str) and ObjectId.is_valid(value):
        return ObjectId(value)
    return None


def serialize_doc(doc: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if doc is None:
        return None
    result: Dict[str, Any] = {}
    for key, value in doc.items():
        target_key = "id" if key == "_id" else key
        if isinstance(value, ObjectId):
            result[target_key] = str(value)
        elif isinstance(value, datetime):
            result[target_key] = value.isoformat()
        elif isinstance(value, dict):
            result[target_key] = serialize_doc(value)
        elif isinstance(value, list):
            result[target_key] = [
                serialize_doc(item)
                if isinstance(item, dict)
                else (str(item) if isinstance(item, ObjectId) else item)
                for item in value
            ]
        else:
            result[target_key] = value
    return result


def serialize_list(docs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [serialize_doc(d) for d in docs if d is not None]
