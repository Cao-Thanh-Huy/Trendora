import os
import sqlite3
import json
import pytest
from core_engine.models.registry import (
    insert_training_placeholder,
    update_model_status,
    save_model_metadata,
    ModelMetadata,
    PromotionLogRecord,
    save_promotion_log,
    get_promotion_logs,
    enforce_model_retention,
    init_registry_db,
    save_job_status,
    get_job_status,
    JobStatusRecord,
    cleanup_old_logs,
)

@pytest.fixture(autouse=True)
def setup_db():
    db_path = os.path.join(os.path.dirname(__file__), '../../../data/registry.db')
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    init_registry_db(db_path)

def test_insert_training_placeholder():
    insert_training_placeholder("test_model_v1")
    
    db_path = os.path.join(os.path.dirname(__file__), '../../../data/registry.db')
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT status, last_trained, best_params_json, metrics_json, artifact_path FROM models WHERE id='test_model_v1'")
    row = cursor.fetchone()
    conn.close()
    
    assert row is not None
    assert row[0] == 'TRAINING'
    assert row[1] == 0
    assert row[2] == '{}'
    assert row[3] == '{}'
    assert row[4] == ''

def test_update_model_status():
    insert_training_placeholder("test_model_v2")
    
    update_model_status("test_model_v2", "active")
    
    db_path = os.path.join(os.path.dirname(__file__), '../../../data/registry.db')
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT status FROM models WHERE id='test_model_v2'")
    status = cursor.fetchone()[0]
    conn.close()
    
    assert status == 'active'

    update_model_status("test_model_v2", "failed")
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT status FROM models WHERE id='test_model_v2'")
    status = cursor.fetchone()[0]
    conn.close()
    
    assert status == 'failed'

    update_model_status("test_model_v2", "retired")
    
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT status FROM models WHERE id='test_model_v2'")
    status = cursor.fetchone()[0]
    conn.close()
    
    assert status == 'retired'

def test_promotion_logs_table_and_save_get():
    log_rec = PromotionLogRecord(
        id="log_1",
        model_id="catboost_v2",
        date="2026-07-25",
        status="PROMOTED",
        reason="Win rate improved by 5%",
        win_rate_old=0.52,
        win_rate_new=0.57,
        improvement_pct=0.096,
        warning=False,
        timestamp=1700000000
    )
    save_promotion_log(log_rec)

    logs_all = get_promotion_logs()
    assert len(logs_all) >= 1
    target = [l for l in logs_all if l.id == "log_1"][0]
    assert target.model_id == "catboost_v2"
    assert target.status == "PROMOTED"
    assert target.win_rate_new == 0.57

    logs_model = get_promotion_logs(model_id="catboost_v2")
    assert len(logs_model) >= 1
    assert logs_model[0].id == "log_1"

def test_enforce_model_retention():
    # Create 4 models for algorithm 'lightgbm'
    for i, wr in enumerate([0.50, 0.55, 0.58, 0.60], start=1):
        m = ModelMetadata(
            id=f"lightgbm_v{i}",
            status="active",
            last_trained=1700000000 + i,
            best_params_json="{}",
            metrics_json=json.dumps({"win_rate": wr}),
            artifact_path=f"models/lightgbm_v{i}.cbm"
        )
        save_model_metadata(m)

    # Enforce keeping top 3 algorithms by win_rate
    enforce_model_retention("lightgbm", max_retained=3)

    db_path = os.path.join(os.path.dirname(__file__), '../../../data/registry.db')
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT id, status FROM models WHERE id LIKE 'lightgbm_v%'")
    rows = dict(cursor.fetchall())
    conn.close()

    # lightgbm_v1 had win_rate 0.50 (lowest), so it should be retired
    assert rows["lightgbm_v1"] == "retired"
    assert rows["lightgbm_v2"] == "active"
    assert rows["lightgbm_v3"] == "active"
    assert rows["lightgbm_v4"] == "active"

def test_force_promote_model():
    from core_engine.models.registry import force_promote_model
    # Create models for testing force promote
    m1 = ModelMetadata(
        id="xgboost_v1",
        status="active",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json="{}",
        artifact_path=""
    )
    m2 = ModelMetadata(
        id="xgboost_v2",
        status="retired",
        last_trained=1700000001,
        best_params_json="{}",
        metrics_json="{}",
        artifact_path=""
    )
    save_model_metadata(m1)
    save_model_metadata(m2)
    
    # Try to force promote xgboost_v2
    force_promote_model("xgboost_v2")
    
    db_path = os.path.join(os.path.dirname(__file__), '../../../data/registry.db')
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT id, status FROM models WHERE id LIKE 'xgboost_v%'")
    rows = dict(cursor.fetchall())
    conn.close()
    
    assert rows["xgboost_v1"] == "retired"
    assert rows["xgboost_v2"] == "active"
    
    # Check promotion log
    logs = get_promotion_logs(model_id="xgboost_v2")
    assert len(logs) >= 1
    assert logs[0].reason == "manual_rollback"
    assert logs[0].status == "PROMOTED"

def test_force_promote_model_already_active():
    from core_engine.models.registry import force_promote_model
    # Try to force promote the active one, should raise ValueError
    with pytest.raises(ValueError, match="is already active"):
        force_promote_model("xgboost_v2")

def test_force_promote_model_not_found():
    from core_engine.models.registry import force_promote_model
    with pytest.raises(ValueError, match="not found"):
        force_promote_model("nonexistent_v1")

def test_job_status_operations():
    job = JobStatusRecord(
        id="job_sync_1",
        type="sync",
        status="running",
        progress="10%",
        error="",
        timestamp=1700000000
    )
    save_job_status(job)
    
    fetched = get_job_status("job_sync_1")
    assert fetched is not None
    assert fetched.id == "job_sync_1"
    assert fetched.type == "sync"
    assert fetched.status == "running"
    assert fetched.progress == "10%"
    assert fetched.error == ""
    assert fetched.timestamp == 1700000000

    job.status = "completed"
    job.progress = "100%"
    save_job_status(job)
    
    fetched = get_job_status("job_sync_1")
    assert fetched.status == "completed"
    assert fetched.progress == "100%"

def test_cleanup_old_logs():
    import time
    now = int(time.time())
    # Create old logs
    old_job = JobStatusRecord(
        id="old_job", type="test", status="done", progress="", error="", timestamp=now - 800000
    )
    save_job_status(old_job)
    
    recent_job = JobStatusRecord(
        id="recent_job", type="test", status="done", progress="", error="", timestamp=now - 300000
    )
    save_job_status(recent_job)
    
    old_promo = PromotionLogRecord(
        id="old_promo", model_id="m1", date="2020-01-01", status="PROMOTED", timestamp=now - 800000
    )
    save_promotion_log(old_promo)
    
    recent_promo = PromotionLogRecord(
        id="recent_promo", model_id="m1", date="2020-01-01", status="PROMOTED", timestamp=now - 300000
    )
    save_promotion_log(recent_promo)
    
    cleanup_old_logs(604800)
    
    assert get_job_status("old_job") is None
    assert get_job_status("recent_job") is not None
    
    promos = get_promotion_logs()
    assert not any(p.id == "old_promo" for p in promos)
    assert any(p.id == "recent_promo" for p in promos)

