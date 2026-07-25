import pytest
from fastapi.testclient import TestClient
import json

from api.main import app
from core_engine.models.registry import save_job_status, JobStatusRecord, init_registry_db
import os
import time

client = TestClient(app)

@pytest.fixture(autouse=True)
def setup_db(tmp_path):
    db_path = str(tmp_path / "test_registry.db")
    # Patch REGISTRY_DB_PATH for tests if needed, or just rely on init_registry_db
    from core_engine.models import registry
    old_db = registry.REGISTRY_DB_PATH
    registry.REGISTRY_DB_PATH = db_path
    registry.LOCK_PATH = db_path + ".lock"
    
    init_registry_db(db_path)
    
    yield
    
    registry.REGISTRY_DB_PATH = old_db
    registry.LOCK_PATH = old_db + ".lock"

def test_get_job_status_success():
    job = JobStatusRecord(
        id="test_job_1",
        type="backup",
        status="running",
        progress="50%",
        error="",
        timestamp=int(time.time())
    )
    save_job_status(job)
    
    response = client.get("/api/jobs/test_job_1")
    assert response.status_code == 200
    data = response.json()
    assert data["id"] == "test_job_1"
    assert data["type"] == "backup"
    assert data["status"] == "running"
    assert data["progress"] == "50%"

def test_get_job_status_not_found():
    response = client.get("/api/jobs/non_existent")
    assert response.status_code == 404
