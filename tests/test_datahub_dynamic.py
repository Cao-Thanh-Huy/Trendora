import pytest
import duckdb
import os
import json
import glob
from unittest.mock import patch

from core_engine.datahub.compute_features import compute_features_m1
from core_engine.storage.duckdb_conn import get_duckdb_conn

@pytest.fixture
def mock_db():
    conn = duckdb.connect(':memory:')
    conn.execute("""
        CREATE TABLE raw_ohlcv_m1 (
            ts TIMESTAMP,
            open DOUBLE,
            high DOUBLE,
            low DOUBLE,
            close DOUBLE,
            volume DOUBLE
        )
    """)
    conn.execute("""
        INSERT INTO raw_ohlcv_m1 VALUES
        ('2023-01-01 00:00:00', 100, 105, 95, 102, 1000),
        ('2023-01-01 00:01:00', 102, 108, 100, 105, 1500),
        ('2023-01-01 00:02:00', 105, 110, 102, 108, 1200),
        ('2023-01-01 00:03:00', 108, 112, 105, 110, 1300),
        ('2023-01-01 00:04:00', 110, 115, 108, 112, 1400)
    """)
    return conn

@pytest.fixture
def mock_feature_json(tmp_path):
    feature_dir = tmp_path / "data" / "feature_sets"
    feature_dir.mkdir(parents=True, exist_ok=True)
    
    feature_file = feature_dir / "selected_feature_set_v1.json"
    features = [
        {"name": "rsi_14", "fn": "rsi", "params": {"window": 14}},
        {"name": "ema_20", "fn": "ema", "params": {"fast": 10, "slow": 20}} # ema cross actually
    ]
    
    with open(feature_file, "w") as f:
        json.dump(features, f)
        
    return str(feature_dir)

@patch('core_engine.datahub.compute_features.get_duckdb_conn')
def test_compute_features_m1(mock_get_conn, mock_db, mock_feature_json):
    mock_get_conn.return_value = mock_db
    
    # We also need to patch the path to data/feature_sets
    with patch('core_engine.datahub.compute_features.FEATURE_DIR', mock_feature_json, create=True):
        compute_features_m1()
        
    # Verify the table was created and has correct columns
    df = mock_db.execute("SELECT * FROM features_m1").df()
    
    assert "ts" in df.columns
    assert "rsi_14" in df.columns
    assert "ema_20" in df.columns
    
    # Check length
    assert len(df) == 5
