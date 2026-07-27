
import pytest
from unittest.mock import MagicMock, patch
import os
import json

from core_engine.feature_selector.optimizer import process_feature_selector_jobs

@patch("core_engine.feature_selector.optimizer.get_sqlite_conn")
@patch("core_engine.feature_selector.optimizer.evaluate_features_proxy")
@patch("core_engine.feature_selector.optimizer.FileLock")
def test_process_feature_selector_jobs_dynamic_schema(mock_file_lock, mock_evaluate, mock_sqlite_conn):
    # Setup mock DB row
    mock_conn = MagicMock()
    mock_cursor = MagicMock()
    mock_conn.cursor.return_value = mock_cursor
    mock_sqlite_conn.return_value = mock_conn
    
    # First call to fetchone returns a job, second call for performance table updates
    job_id = "test-job-id"
    params = {
        "close": True,
        "volume": True,
        "open": False,
        "rsi": 14,
        "macd": {"fast": 12, "slow": 26, "signal": 9},
        "bb": {"window": 20, "std_dev": 2.0}
    }
    
    mock_cursor.fetchone.side_effect = [
        (job_id, json.dumps(params)), # the pending job
        None, # no existing performance for close
        None, # volume
        None, # rsi
        None, # macd
        None  # bb
    ]
    
    mock_evaluate.return_value = 0.85
    
    process_feature_selector_jobs()
    
    # Assert evaluate_features_proxy was called with the correctly mapped features
    assert mock_evaluate.called
    features_list = mock_evaluate.call_args[0][0]
    
    # We expect close, volume, rsi_14, macd, bb to be in the list
    feature_names = [f["name"] for f in features_list]
    assert "close" in feature_names
    assert "volume" in feature_names
    assert "open" not in feature_names
    assert "rsi_14" in feature_names
    assert "macd" in feature_names
    assert "bb" in feature_names
    
    # Validate specific MACD and BB params
    macd_feat = next(f for f in features_list if f["name"] == "macd")
    assert macd_feat["params"] == {"fast": 12, "slow": 26, "signal": 9}
    
    bb_feat = next(f for f in features_list if f["name"] == "bb")
    assert bb_feat["params"] == {"window": 20, "std_dev": 2.0}
