import pytest

from scripts.seed_demo_data import seed_demo_records
from tests.inmemory_mongo import InMemoryDatabase


@pytest.mark.asyncio
async def test_seed_demo_records_is_idempotent():
    db = InMemoryDatabase()
    first = await seed_demo_records(db)
    assert first["professors"] == 1
    assert first["assignments"] == 3
    assert first["students"] == 4
    assert first["semesters"] == 2

    # Running a second time creates zero duplicates
    second = await seed_demo_records(db)
    assert second["professors"] == 0
    assert second["students"] == 0
    assert second["semesters"] == 0
