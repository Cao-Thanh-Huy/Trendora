import os
import sqlite3
import pytest
from core_engine.models.registry import (
    insert_training_placeholder,
    update_model_status,
)

@pytest.fixture(autouse=True)
def setup_db():
    db_path = os.path.join(os.path.dirname(__file__), '../../../data/registry.db')
    os.makedirs(os.path.dirname(db_path), exist_ok=True)
    conn = sqlite3.connect(db_path)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS models (
            id TEXT PRIMARY KEY,
            status TEXT,
            last_trained BIGINT,
            best_params_json TEXT,
            metrics_json TEXT,
            artifact_path TEXT
        )
    """)
    conn.commit()
    conn.close()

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
