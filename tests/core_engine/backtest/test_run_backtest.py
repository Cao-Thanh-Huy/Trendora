import pytest
import duckdb
import sqlite3
import pandas as pd
import numpy as np
from datetime import datetime

from core_engine.backtest.run_backtest import compute_backtest
from core_engine.storage.duckdb_conn import init_duckdb

@pytest.fixture
def mock_duckdb():
    conn = duckdb.connect(':memory:')
    init_duckdb(conn)
    
    conn.execute("""
        CREATE TABLE raw_ohlcv_m1 (
            ts BIGINT PRIMARY KEY,
            open DOUBLE,
            high DOUBLE,
            low DOUBLE,
            close DOUBLE,
            volume DOUBLE
        )
    """)
    
    conn.execute("""
        CREATE TABLE predictions_raw (
            timestamp BIGINT,
            model_id VARCHAR,
            prediction VARCHAR,
            confidence DOUBLE,
            PRIMARY KEY (timestamp, model_id)
        )
    """)
    
    # 5 candles: ts 1000, 2000, 3000, 4000, 5000
    # closes: 100.0, 110.0, 105.0, 95.0, 100.0
    conn.execute("""
        INSERT INTO raw_ohlcv_m1 VALUES
        (1000, 100.0, 105.0, 95.0, 100.0, 1000),
        (2000, 100.0, 115.0, 98.0, 110.0, 1000),
        (3000, 110.0, 112.0, 100.0, 105.0, 1000),
        (4000, 105.0, 108.0, 90.0, 95.0, 1000),
        (5000, 95.0, 102.0, 92.0, 100.0, 1000)
    """)
    
    # Predictions for model_1:
    # 1000: "up" -> next close is 110.0 (> 100.0) -> WIN
    # 2000: "up" -> next close is 105.0 (< 110.0) -> LOSS
    # 3000: "down" -> next close is 95.0 (< 105.0) -> WIN
    # 4000: "flat" -> next close is 100.0 (> 95.0) -> LOSS
    conn.execute("""
        INSERT INTO predictions_raw VALUES
        (1000, 'model_1', 'up', 0.9),
        (2000, 'model_1', 'up', 0.8),
        (3000, 'model_1', 'down', 0.85),
        (4000, 'model_1', 'flat', 0.7)
    """)
    
    return conn

def test_compute_backtest_basic(mock_duckdb):
    win_rate, equity_df = compute_backtest(
        model_id="model_1",
        initial_capital=10000.0,
        fee=0.0015,
        duck_conn=mock_duckdb
    )
    
    # 4 evaluated candles (1000, 2000, 3000, 4000): 2 wins ("up" at 1000, "down" at 3000) out of 4 -> win_rate = 0.5
    assert win_rate == pytest.approx(0.5)
    
    assert len(equity_df) == 5
    assert "timestamp" in equity_df.columns
    assert "model_id" in equity_df.columns
    assert "equity" in equity_df.columns
    assert "drawdown" in equity_df.columns
    
    # Verify DuckDB persistence
    stored_df = mock_duckdb.execute("SELECT * FROM backtest_equity_curves WHERE model_id = 'model_1' ORDER BY timestamp ASC").df()
    assert len(stored_df) == 5
    assert stored_df.iloc[0]["model_id"] == "model_1"

def test_compute_backtest_fees_applied(mock_duckdb):
    _, equity_df_no_fee = compute_backtest("model_1", fee=0.0, slippage_pct=0.0, duck_conn=mock_duckdb)
    _, equity_df_with_fee = compute_backtest("model_1", fee=0.0015, slippage_pct=0.0, duck_conn=mock_duckdb)
    _, equity_df_with_slippage = compute_backtest("model_1", fee=0.0015, slippage_pct=0.0005, duck_conn=mock_duckdb)
    
    # With fee should result in lower equity at final candle due to trading fees
    assert equity_df_with_fee.iloc[-1]["equity"] < equity_df_no_fee.iloc[-1]["equity"]
    
    # With slippage should result in even lower equity
    assert equity_df_with_slippage.iloc[-1]["equity"] < equity_df_with_fee.iloc[-1]["equity"]

def test_compute_backtest_empty_data():
    conn = duckdb.connect(':memory:')
    init_duckdb(conn)
    conn.execute("""
        CREATE TABLE raw_ohlcv_m1 (
            ts BIGINT PRIMARY KEY,
            open DOUBLE, high DOUBLE, low DOUBLE, close DOUBLE, volume DOUBLE
        )
    """)
    conn.execute("""
        CREATE TABLE predictions_raw (
            timestamp BIGINT, model_id VARCHAR, prediction VARCHAR, confidence DOUBLE,
            PRIMARY KEY (timestamp, model_id)
        )
    """)
    
    win_rate, equity_df = compute_backtest("non_existent_model", duck_conn=conn)
    assert win_rate == 0.0
    assert len(equity_df) == 0

def test_compute_backtest_time_filter(mock_duckdb):
    win_rate, equity_df = compute_backtest(
        model_id="model_1",
        start_time=2000,
        end_time=4000,
        duck_conn=mock_duckdb
    )
    # Filtered to 2000, 3000, 4000 (3 candles)
    assert len(equity_df) == 3

def test_compute_backtest_from_sqlite_file(tmp_path):
    sqlite_file = tmp_path / "registry.db"
    from core_engine.storage.sqlite_conn import get_sqlite_conn
    with get_sqlite_conn(str(sqlite_file)) as s_conn:
        s_conn.execute("""
            CREATE TABLE predictions_raw (
                timestamp BIGINT,
                model_id TEXT,
                prediction TEXT,
                confidence DOUBLE
            )
        """)
        s_conn.execute("""
            INSERT INTO predictions_raw VALUES
            (1000, 'model_sqlite', 'up', 0.9),
            (2000, 'model_sqlite', 'down', 0.8)
        """)
        s_conn.commit()

    d_conn = duckdb.connect(':memory:')
    init_duckdb(d_conn)
    d_conn.execute("""
        CREATE TABLE raw_ohlcv_m1 (
            ts BIGINT PRIMARY KEY, open DOUBLE, high DOUBLE, low DOUBLE, close DOUBLE, volume DOUBLE
        )
    """)
    d_conn.execute("""
        INSERT INTO raw_ohlcv_m1 VALUES
        (1000, 100, 105, 95, 100, 1000),
        (2000, 100, 110, 95, 105, 1000),
        (3000, 105, 108, 90, 95, 1000)
    """)

    win_rate, equity_df = compute_backtest(
        model_id="model_sqlite",
        duck_conn=d_conn,
        registry_db_path=str(sqlite_file)
    )

    # 1000 ("up" -> next 105 > 100) WIN
    # 2000 ("down" -> next 95 < 105) WIN
    # Win rate 2/2 = 1.0
    assert win_rate == pytest.approx(1.0)
    assert len(equity_df) == 3

def test_calculate_prediction_stats(mock_duckdb, tmp_path):
    from core_engine.backtest.run_backtest import calculate_prediction_stats
    from core_engine.storage.sqlite_conn import get_sqlite_conn
    
    sqlite_file = tmp_path / "registry.db"
    with get_sqlite_conn(str(sqlite_file)) as s_conn:
        s_conn.execute("""
            CREATE TABLE predictions_raw (
                timestamp BIGINT,
                model_id TEXT,
                prediction TEXT,
                confidence DOUBLE
            )
        """)
        s_conn.execute("""
            CREATE TABLE IF NOT EXISTS prediction_stats (
                model_id TEXT,
                timestamp DATETIME,
                rolling_accuracy_7d REAL,
                total_trades INTEGER,
                net_profit_after_fee REAL
            )
        """)
        s_conn.commit()
    
    # Run the function
    stats = calculate_prediction_stats("model_1", duck_conn=mock_duckdb, registry_db_path=str(sqlite_file))
    
    # Check the result
    assert stats["model_id"] == "model_1"
    assert "timestamp" in stats
    assert stats["rolling_accuracy_7d"] >= 0.0
    assert stats["total_trades"] == 3
    assert type(stats["net_profit_after_fee"]) == float
    
    # Check SQLite persistence
    with get_sqlite_conn(str(sqlite_file)) as s_conn:
        cursor = s_conn.cursor()
        cursor.execute("SELECT model_id, rolling_accuracy_7d, total_trades, net_profit_after_fee FROM prediction_stats")
        row = cursor.fetchone()
    
    assert row is not None
    assert row[0] == "model_1"
    assert row[1] == stats["rolling_accuracy_7d"]
    assert row[2] == stats["total_trades"]
    assert row[3] == stats["net_profit_after_fee"]

