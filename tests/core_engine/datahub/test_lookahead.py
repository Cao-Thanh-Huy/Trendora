import pytest
import polars as pl
import duckdb
from unittest.mock import patch
from datetime import datetime, timedelta

from core_engine.datahub.compute_features import compute_features_m1, compute_experimental_feature
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.models.registry import FeatureSetDef, FeatureItemDef

def generate_mock_data(size=20, spike_at_end=False):
    start_ts = datetime(2023, 1, 1, 0, 0, 0)
    data = []
    base_price = 10.0
    for i in range(size):
        ts_val = start_ts + timedelta(minutes=i)
        
        if spike_at_end and i >= 16:
            # Huge spikes at T+1, T+2, etc. (indices 16 to 19)
            close = base_price * (i * 2) 
        else:
            close = base_price + (i % 3)
            
        data.append((
            int(ts_val.timestamp()), # Use BIGINT ts according to how data is typically stored
            close - 1, # open
            close + 2, # high
            close - 2, # low
            close,     # close
            1000.0     # volume
        ))
    return data

def setup_db(spike=False):
    conn = duckdb.connect(':memory:')
    conn.execute("""
        CREATE TABLE raw_ohlcv_m1 (
            ts BIGINT,
            open DOUBLE,
            high DOUBLE,
            low DOUBLE,
            close DOUBLE,
            volume DOUBLE
        )
    """)
    conn.execute("""
        CREATE TABLE features_experimental (
            ts BIGINT,
            feature_name VARCHAR,
            value DOUBLE,
            PRIMARY KEY (ts, feature_name)
        )
    """)
    data = generate_mock_data(size=20, spike_at_end=spike)
    conn.executemany("INSERT INTO raw_ohlcv_m1 VALUES (?, ?, ?, ?, ?, ?)", data)
    return conn

@pytest.fixture
def base_db():
    return setup_db(spike=False)

@pytest.fixture
def spiked_db():
    return setup_db(spike=True)

def get_mock_active_feature_set():
    return FeatureSetDef(
        id="test_fs",
        version=1,
        created_at=0,
        epsilon=0.0,
        features=[
            FeatureItemDef(name="f_rsi", fn="rsi", params={"window": 5}),
            FeatureItemDef(name="f_ema", fn="ema", params={"fast": 3, "slow": 6}),
            FeatureItemDef(name="f_macd", fn="macd", params={"fast": 3, "slow": 6, "signal": 3}),
            FeatureItemDef(name="f_bb", fn="bb", params={"window": 5, "num_std": 2.0}),
        ],
        eval_score={},
        is_active=True
    )

@patch('core_engine.datahub.compute_features.get_duckdb_conn')
@patch('core_engine.datahub.compute_features.get_active_feature_set')
def test_lookahead_bias_compute_features_m1(mock_get_active_fs, mock_get_conn, base_db, spiked_db):
    mock_get_active_fs.return_value = get_mock_active_feature_set()
    
    # 1. Compute features with BASE data
    mock_get_conn.return_value = base_db
    compute_features_m1()
    df_base = base_db.execute("SELECT * FROM features_m1 ORDER BY ts ASC").pl()
    
    # 2. Compute features with SPIKED future data
    mock_get_conn.return_value = spiked_db
    compute_features_m1()
    df_spiked = spiked_db.execute("SELECT * FROM features_m1 ORDER BY ts ASC").pl()
    
    # 3. Assert exact match for T <= 15 (before spike)
    assert len(df_base) == 20
    assert len(df_spiked) == 20
    
    for i in range(16):
        row_base = df_base.row(i, named=True)
        row_spiked = df_spiked.row(i, named=True)
        
        for col in ["f_rsi", "f_ema", "f_macd", "f_bb"]:
            val_base = row_base[col]
            val_spiked = row_spiked[col]
            
            if val_base is not None and val_spiked is not None:
                assert val_base == pytest.approx(val_spiked, rel=1e-9), f"Lookahead bias at row {i}, col {col}"
            else:
                assert val_base == val_spiked

@patch('core_engine.datahub.compute_features.get_duckdb_conn')
def test_lookahead_bias_experimental_feature(mock_get_conn, base_db, spiked_db):
    feat_name = "test_ema"
    
    # 1. Compute experimental feature with BASE data
    mock_get_conn.return_value = base_db
    compute_experimental_feature(feat_name, "ema", {"fast": 3, "slow": 6})
    df_base = base_db.execute("SELECT ts, value FROM features_experimental WHERE feature_name = ? ORDER BY ts ASC", (feat_name,)).pl()
    
    # 2. Compute experimental feature with SPIKED data
    mock_get_conn.return_value = spiked_db
    compute_experimental_feature(feat_name, "ema", {"fast": 3, "slow": 6})
    df_spiked = spiked_db.execute("SELECT ts, value FROM features_experimental WHERE feature_name = ? ORDER BY ts ASC", (feat_name,)).pl()
    
    assert len(df_base) == 20
    assert len(df_spiked) == 20
    
    # 3. Check for lookahead bias
    for i in range(16):
        val_base = df_base.row(i, named=True)["value"]
        val_spiked = df_spiked.row(i, named=True)["value"]
        if val_base is not None and val_spiked is not None:
            assert val_base == pytest.approx(val_spiked, rel=1e-9), f"Lookahead bias at row {i}"
        else:
            assert val_base == val_spiked
