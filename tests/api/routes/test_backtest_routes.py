import pytest
import os
from fastapi.testclient import TestClient
from api.main import app
from core_engine.storage.duckdb_conn import get_duckdb_conn, init_duckdb
from core_engine.storage.sqlite_conn import get_sqlite_conn
from core_engine.models.registry import init_registry_db, save_promotion_log, PromotionLogRecord

client = TestClient(app)

def test_get_backtest_equity_empty(tmp_path):
    response = client.get("/api/backtest/equity?model_id=non_existent_model")
    assert response.status_code == 200
    json_data = response.json()
    assert json_data["model_id"] == "non_existent_model"
    assert json_data["data"] == []

def test_get_backtest_equity_with_data(tmp_path):
    duck_conn = get_duckdb_conn()
    init_duckdb(duck_conn)
    
    # Clean existing test data for model
    duck_conn.execute("DELETE FROM backtest_equity_curves WHERE model_id = 'test_model_api'")
    
    # Insert dummy backtest equity curve
    duck_conn.execute("""
        INSERT INTO backtest_equity_curves (timestamp, model_id, equity, drawdown)
        VALUES 
            (TIMESTAMP '2026-01-01 00:00:00', 'test_model_api', 10000.0, 0.0),
            (TIMESTAMP '2026-01-01 00:01:00', 'test_model_api', 10500.0, 0.0)
    """)
    
    response = client.get("/api/backtest/equity?model_id=test_model_api")
    assert response.status_code == 200
    json_data = response.json()
    assert json_data["model_id"] == "test_model_api"
    assert len(json_data["data"]) == 2
    assert json_data["data"][0]["equity"] == 10000.0
    assert json_data["data"][1]["equity"] == 10500.0

def test_get_backtest_equity_missing_model_id():
    response = client.get("/api/backtest/equity")
    assert response.status_code == 422
