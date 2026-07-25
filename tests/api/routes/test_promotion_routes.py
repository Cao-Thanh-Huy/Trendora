import pytest
import os
import time
from fastapi.testclient import TestClient
from api.main import app
from core_engine.models.registry import save_promotion_log, PromotionLogRecord, init_registry_db

client = TestClient(app)

def test_get_promotion_logs_by_model_empty():
    response = client.get("/api/models/non_existent_model/promotion_logs")
    assert response.status_code == 200
    json_data = response.json()
    assert json_data["model_id"] == "non_existent_model"
    assert json_data["data"] == []

def test_get_promotion_logs_by_model_with_data():
    now_ts = int(time.time() * 1000)
    rec = PromotionLogRecord(
        id="prom_test_001",
        model_id="test_model_prom_1",
        date="2026-07-25",
        status="PROMOTED",
        reason="Win rate improved",
        win_rate_old=0.55,
        win_rate_new=0.62,
        improvement_pct=0.127,
        warning=False,
        timestamp=now_ts
    )
    save_promotion_log(rec)

    response = client.get("/api/models/test_model_prom_1/promotion_logs")
    assert response.status_code == 200
    json_data = response.json()
    assert json_data["model_id"] == "test_model_prom_1"
    assert len(json_data["data"]) >= 1
    item = [x for x in json_data["data"] if x["id"] == "prom_test_001"][0]
    assert item["status"] == "PROMOTED"
    assert item["win_rate_new"] == 0.62

def test_get_global_promotions():
    now_ts = int(time.time() * 1000)
    rec1 = PromotionLogRecord(
        id="prom_global_001",
        model_id="model_g1",
        date="2026-07-25",
        status="PROMOTED",
        reason="Improved",
        win_rate_old=0.50,
        win_rate_new=0.58,
        improvement_pct=0.16,
        warning=False,
        timestamp=now_ts
    )
    rec2 = PromotionLogRecord(
        id="prom_global_002",
        model_id="model_g2",
        date="2026-07-25",
        status="REJECTED",
        reason="No improvement",
        win_rate_old=0.60,
        win_rate_new=0.55,
        improvement_pct=-0.08,
        warning=True,
        timestamp=now_ts + 1000
    )
    save_promotion_log(rec1)
    save_promotion_log(rec2)

    response = client.get("/api/promotions")
    assert response.status_code == 200
    json_data = response.json()
    assert "data" in json_data
    assert len(json_data["data"]) >= 2
    ids = [x["id"] for x in json_data["data"]]
    assert "prom_global_001" in ids
    assert "prom_global_002" in ids
