import copy
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

from bson import ObjectId
from pymongo.errors import DuplicateKeyError


def _get_nested(doc: Dict[str, Any], path: str) -> Any:
    curr: Any = doc
    for part in path.split("."):
        if isinstance(curr, dict) and part in curr:
            curr = curr[part]
        else:
            return None
    return curr


def _set_nested(doc: Dict[str, Any], path: str, value: Any) -> None:
    parts = path.split(".")
    curr = doc
    for p in parts[:-1]:
        if p not in curr or not isinstance(curr[p], dict):
            curr[p] = {}
        curr = curr[p]
    curr[parts[-1]] = value


def _matches(doc: Dict[str, Any], query: Dict[str, Any]) -> bool:
    if not query:
        return True
    for key, condition in query.items():
        if key == "$and":
            if not all(_matches(doc, sub) for sub in condition):
                return False
            continue
        if key == "$or":
            if not any(_matches(doc, sub) for sub in condition):
                return False
            continue

        val = _get_nested(doc, key)
        if isinstance(condition, dict):
            for op, target in condition.items():
                if op == "$ne":
                    if val == target:
                        return False
                elif op == "$in":
                    if isinstance(val, list):
                        if not any(v in target for v in val):
                            return False
                    elif val not in target:
                        return False
                elif op == "$nin":
                    if isinstance(val, list):
                        if any(v in target for v in val):
                            return False
                    elif val in target:
                        return False
                elif op == "$gte":
                    if val is None or val < target:
                        return False
                elif op == "$gt":
                    if val is None or val <= target:
                        return False
                elif op == "$lte":
                    if val is None or val > target:
                        return False
                elif op == "$lt":
                    if val is None or val >= target:
                        return False
                elif op == "$exists":
                    exists = val is not None
                    if bool(target) != exists:
                        return False
                elif op == "$regex":
                    flags = re.IGNORECASE if "i" in condition.get("$options", "") else 0
                    if val is None or not re.search(target, str(val), flags):
                        return False
                elif op == "$options":
                    continue
        else:
            if isinstance(val, list):
                if condition not in val:
                    return False
            elif val != condition:
                return False
    return True


@dataclass
class InsertOneResult:
    inserted_id: ObjectId


@dataclass
class InsertManyResult:
    inserted_ids: List[ObjectId]


@dataclass
class UpdateResult:
    matched_count: int
    modified_count: int
    upserted_id: Optional[ObjectId] = None


@dataclass
class DeleteResult:
    deleted_count: int


class InMemoryCursor:
    def __init__(self, docs: List[Dict[str, Any]]) -> None:
        self._docs = docs
        self._sort_spec: Optional[List[Tuple[str, int]]] = None
        self._skip = 0
        self._limit: Optional[int] = None

    def sort(self, key_or_list: Any, direction: int = 1) -> "InMemoryCursor":
        if isinstance(key_or_list, list):
            self._sort_spec = key_or_list
        else:
            self._sort_spec = [(key_or_list, direction)]
        return self

    def skip(self, count: int) -> "InMemoryCursor":
        self._skip = count
        return self

    def limit(self, count: int) -> "InMemoryCursor":
        self._limit = count
        return self

    async def to_list(self, length: Optional[int] = None) -> List[Dict[str, Any]]:
        docs = [copy.deepcopy(d) for d in self._docs]
        if self._sort_spec:
            for key, direction in reversed(self._sort_spec):
                docs.sort(key=lambda d: (str(_get_nested(d, key) or "")), reverse=(direction < 0))
        if self._skip:
            docs = docs[self._skip :]
        limit = self._limit if self._limit is not None else length
        if limit is not None:
            docs = docs[:limit]
        return docs


class InMemoryCollection:
    def __init__(self, name: str) -> None:
        self.name = name
        self._docs: List[Dict[str, Any]] = []
        self._unique_indexes: List[List[str]] = []

    async def create_index(self, keys: List[Tuple[str, int]], unique: bool = False, **_: Any) -> str:
        if unique:
            field_names = [k[0] for k in keys]
            if field_names not in self._unique_indexes:
                self._unique_indexes.append(field_names)
        return "_".join(k[0] for k in keys)

    def _check_unique(self, candidate: Dict[str, Any], exclude_id: Optional[ObjectId] = None) -> None:
        for fields in self._unique_indexes:
            key_vals = tuple(_get_nested(candidate, f) for f in fields)
            for existing in self._docs:
                if exclude_id is not None and existing["_id"] == exclude_id:
                    continue
                if tuple(_get_nested(existing, f) for f in fields) == key_vals:
                    raise DuplicateKeyError(f"Duplicate key on {fields}")

    def _apply_projection(self, doc: Dict[str, Any], projection: Optional[Dict[str, int]]) -> Dict[str, Any]:
        if not projection:
            return copy.deepcopy(doc)
        res = {"_id": doc["_id"]}
        for k, v in projection.items():
            if v:
                res[k] = copy.deepcopy(_get_nested(doc, k))
        return res

    async def find_one(
        self,
        query: Optional[Dict[str, Any]] = None,
        projection: Optional[Dict[str, int]] = None,
        sort: Optional[List[Tuple[str, int]]] = None,
    ) -> Optional[Dict[str, Any]]:
        matched = [d for d in self._docs if _matches(d, query or {})]
        if sort:
            for key, direction in reversed(sort):
                matched.sort(key=lambda d: str(_get_nested(d, key) or ""), reverse=(direction < 0))
        if not matched:
            return None
        return self._apply_projection(matched[0], projection)

    def find(self, query: Optional[Dict[str, Any]] = None, projection: Optional[Dict[str, int]] = None) -> InMemoryCursor:
        matched = [self._apply_projection(d, projection) for d in self._docs if _matches(d, query or {})]
        return InMemoryCursor(matched)

    async def count_documents(self, query: Optional[Dict[str, Any]] = None) -> int:
        return sum(1 for d in self._docs if _matches(d, query or {}))

    async def insert_one(self, doc: Dict[str, Any]) -> InsertOneResult:
        new_doc = copy.deepcopy(doc)
        if "_id" not in new_doc or new_doc["_id"] is None:
            new_doc["_id"] = ObjectId()
        self._check_unique(new_doc)
        self._docs.append(new_doc)
        return InsertOneResult(inserted_id=new_doc["_id"])

    async def insert_many(self, docs: List[Dict[str, Any]]) -> InsertManyResult:
        ids: List[ObjectId] = []
        for d in docs:
            res = await self.insert_one(d)
            ids.append(res.inserted_id)
        return InsertManyResult(inserted_ids=ids)

    def _apply_update(self, doc: Dict[str, Any], update: Dict[str, Any], is_insert: bool = False) -> None:
        if "$set" in update:
            for k, v in update["$set"].items():
                _set_nested(doc, k, copy.deepcopy(v))
        if is_insert and "$setOnInsert" in update:
            for k, v in update["$setOnInsert"].items():
                _set_nested(doc, k, copy.deepcopy(v))
        if "$inc" in update:
            for k, v in update["$inc"].items():
                curr = _get_nested(doc, k) or 0
                _set_nested(doc, k, curr + v)

    async def update_one(self, query: Dict[str, Any], update: Dict[str, Any], upsert: bool = False) -> UpdateResult:
        for doc in self._docs:
            if _matches(doc, query):
                candidate = copy.deepcopy(doc)
                self._apply_update(candidate, update, is_insert=False)
                self._check_unique(candidate, exclude_id=doc["_id"])
                doc.clear()
                doc.update(candidate)
                return UpdateResult(matched_count=1, modified_count=1)

        if upsert:
            new_doc: Dict[str, Any] = {"_id": ObjectId()}
            for k, v in query.items():
                if not k.startswith("$") and not isinstance(v, dict):
                    _set_nested(new_doc, k, copy.deepcopy(v))
            self._apply_update(new_doc, update, is_insert=True)
            self._check_unique(new_doc)
            self._docs.append(new_doc)
            return UpdateResult(matched_count=0, modified_count=0, upserted_id=new_doc["_id"])

        return UpdateResult(matched_count=0, modified_count=0)

    async def update_many(self, query: Dict[str, Any], update: Dict[str, Any]) -> UpdateResult:
        matched = 0
        for doc in self._docs:
            if _matches(doc, query):
                self._apply_update(doc, update, is_insert=False)
                matched += 1
        return UpdateResult(matched_count=matched, modified_count=matched)

    async def delete_one(self, query: Dict[str, Any]) -> DeleteResult:
        for i, doc in enumerate(self._docs):
            if _matches(doc, query):
                del self._docs[i]
                return DeleteResult(deleted_count=1)
        return DeleteResult(deleted_count=0)

    async def delete_many(self, query: Dict[str, Any]) -> DeleteResult:
        before = len(self._docs)
        self._docs = [d for d in self._docs if not _matches(d, query)]
        return DeleteResult(deleted_count=before - len(self._docs))


class InMemoryDatabase:
    def __init__(self) -> None:
        self._collections: Dict[str, InMemoryCollection] = {}

    def __getitem__(self, name: str) -> InMemoryCollection:
        if name not in self._collections:
            self._collections[name] = InMemoryCollection(name)
        return self._collections[name]

    async def command(self, cmd: str) -> Dict[str, Any]:
        if cmd == "ping":
            return {"ok": 1.0}
        return {"ok": 1.0}
