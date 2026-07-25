import pytest
import sqlite3
import os
from fastapi.testclient import TestClient

from api.main import app
from core_engine.models.registry import REGISTRY_DB_PATH

client = TestClient(app)

@pytest.fixture
def setup_db():
    from core_engine.storage.sqlite_conn import get_sqlite_conn
    with get_sqlite_conn(REGISTRY_DB_PATH) as conn:
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS prediction_stats (
                model_id TEXT,
                timestamp DATETIME,
                rolling_accuracy_7d REAL,
                total_trades INTEGER,
                net_profit_after_fee REAL
            )
        """)
        cursor.execute("DELETE FROM prediction_stats WHERE model_id = 'test_model'")
        cursor.execute("""
            INSERT INTO prediction_stats (model_id, timestamp, rolling_accuracy_7d, total_trades, net_profit_after_fee)
            VALUES ('test_model', '2023-10-27T10:00:00Z', 0.65, 42, 150.5)
        """)
        conn.commit()
    yield
    with get_sqlite_conn(REGISTRY_DB_PATH) as conn:
        conn.execute("DELETE FROM prediction_stats WHERE model_id = 'test_model'")
        conn.commit()

def test_get_model_stats(setup_db):
    response = client.get("/api/models/test_model/stats")
    assert response.status_code == 200
    data = response.json()["data"]
    
    assert len(data) == 1
    assert data[0]["model_id"] == "test_model"
    assert data[0]["timestamp"] == "2023-10-27T10:00:00Z"
    assert data[0]["rolling_accuracy_7d"] == 0.65
    assert data[0]["total_trades"] == 42
    assert data[0]["net_profit_after_fee"] == 150.5
