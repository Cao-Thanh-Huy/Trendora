import os
import json
import pytest
from core_engine.models.registry import (
    init_registry_db,
    save_model_metadata,
    ModelMetadata,
    get_all_models,
    get_promotion_logs,
    get_sqlite_conn,
    REGISTRY_DB_PATH
)
from core_engine.backtest.promoter import evaluate_and_promote

@pytest.fixture(autouse=True)
def setup_db():
    init_registry_db()
    with get_sqlite_conn(REGISTRY_DB_PATH) as conn:
        conn.execute("DELETE FROM models")
        conn.execute("DELETE FROM promotion_logs")
        conn.commit()

def test_evaluate_and_promote_success():
    # Setup old model
    old_m = ModelMetadata(
        id="lightgbm_v1",
        status="active",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json=json.dumps({"win_rate": 0.52}),
        artifact_path="models/lightgbm_v1.pkl"
    )
    save_model_metadata(old_m)

    # Setup new model
    new_m = ModelMetadata(
        id="lightgbm_v2",
        status="TRAINING",
        last_trained=1700000100,
        best_params_json="{}",
        metrics_json=json.dumps({"win_rate": 0.58}),
        artifact_path="models/lightgbm_v2.pkl"
    )
    save_model_metadata(new_m)

    # Evaluate and promote: new wr 0.58 > old wr 0.52
    promoted = evaluate_and_promote(
        new_model_id="lightgbm_v2",
        old_model_id="lightgbm_v1",
        win_rate_new=0.58,
        win_rate_old=0.52
    )

    assert promoted is True

    # Check model statuses in DB
    models = {m.id: m.status for m in get_all_models()}
    assert models["lightgbm_v2"] == "active"
    
    # Check promotion log
    logs = get_promotion_logs(model_id="lightgbm_v2")
    assert len(logs) == 1
    log = logs[0]
    assert log.status == "PROMOTED"
    assert log.warning is False
    assert log.win_rate_old == 0.52
    assert log.win_rate_new == 0.58
    assert log.improvement_pct > 0

def test_evaluate_and_promote_rejection():
    old_m = ModelMetadata(
        id="lightgbm_v1",
        status="active",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json=json.dumps({"win_rate": 0.55}),
        artifact_path="models/lightgbm_v1.pkl"
    )
    save_model_metadata(old_m)

    new_m = ModelMetadata(
        id="lightgbm_v2",
        status="TRAINING",
        last_trained=1700000100,
        best_params_json="{}",
        metrics_json=json.dumps({"win_rate": 0.50}),
        artifact_path="models/lightgbm_v2.pkl"
    )
    save_model_metadata(new_m)

    # Evaluate: new wr 0.50 <= old wr 0.55
    promoted = evaluate_and_promote(
        new_model_id="lightgbm_v2",
        old_model_id="lightgbm_v1",
        win_rate_new=0.50,
        win_rate_old=0.55
    )

    assert promoted is False

    models = {m.id: m.status for m in get_all_models()}
    assert models["lightgbm_v1"] == "active"
    assert models["lightgbm_v2"] != "active"

    # Check promotion log yellow/warning
    logs = get_promotion_logs(model_id="lightgbm_v2")
    assert len(logs) == 1
    log = logs[0]
    assert log.status == "REJECTED"
    assert log.warning is True

def test_evaluate_and_promote_no_old_model():
    new_m = ModelMetadata(
        id="catboost_v1",
        status="TRAINING",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json=json.dumps({"win_rate": 0.54}),
        artifact_path="models/catboost_v1.pkl"
    )
    save_model_metadata(new_m)

    promoted = evaluate_and_promote(
        new_model_id="catboost_v1",
        old_model_id=None,
        win_rate_new=0.54,
        win_rate_old=0.0
    )

    assert promoted is True

    models = {m.id: m.status for m in get_all_models()}
    assert models["catboost_v1"] == "active"

    logs = get_promotion_logs(model_id="catboost_v1")
    assert len(logs) == 1
    assert logs[0].status == "PROMOTED"
    assert logs[0].warning is False

def test_evaluate_and_promote_top_3_retention():
    # Insert 4 models for algorithm prefix 'lightgbm'
    for i, wr in enumerate([0.50, 0.55, 0.58, 0.62], start=1):
        m = ModelMetadata(
            id=f"lightgbm_v{i}",
            status="active" if i < 4 else "TRAINING",
            last_trained=1700000000 + i,
            best_params_json="{}",
            metrics_json=json.dumps({"win_rate": wr}),
            artifact_path=f"models/lightgbm_v{i}.pkl"
        )
        save_model_metadata(m)

    # Promote lightgbm_v4 over lightgbm_v3
    promoted = evaluate_and_promote(
        new_model_id="lightgbm_v4",
        old_model_id="lightgbm_v3",
        win_rate_new=0.62,
        win_rate_old=0.58
    )

    assert promoted is True

    models = {m.id: m.status for m in get_all_models()}

    # lightgbm_v1 (win rate 0.50 - 4th best) should be retired
    assert models["lightgbm_v1"] == "retired"
    # Top 3 win rates (v4: 0.62, v3: 0.58, v2: 0.55) should remain retained / active
    assert models["lightgbm_v4"] == "active"
    assert models["lightgbm_v3"] == "active"
    assert models["lightgbm_v2"] == "active"
