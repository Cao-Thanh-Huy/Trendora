import duckdb
import pytest
from core_engine.storage.duckdb_conn import get_duckdb_conn, init_duckdb

def test_init_duckdb_creates_backtest_equity_curves_table(tmp_path):
    db_path = str(tmp_path / "test_market.duckdb")
    conn = duckdb.connect(db_path)
    
    # Initialize DuckDB tables
    init_duckdb(conn)
    
    # Check that table exists
    tables = [row[0] for row in conn.execute("SHOW TABLES").fetchall()]
    assert "backtest_equity_curves" in tables
    
    # Check table structure
    columns = conn.execute("DESCRIBE backtest_equity_curves").fetchall()
    column_dict = {col[0]: col[1] for col in columns}
    
    assert "timestamp" in column_dict
    assert "model_id" in column_dict
    assert "equity" in column_dict
    assert "drawdown" in column_dict
    
    assert column_dict["timestamp"] == "TIMESTAMP"
    assert column_dict["model_id"] == "VARCHAR"
    assert column_dict["equity"] == "DOUBLE"
    assert column_dict["drawdown"] == "DOUBLE"

def test_init_duckdb_default_conn():
    conn = init_duckdb()
    tables = [row[0] for row in conn.execute("SHOW TABLES").fetchall()]
    assert "backtest_equity_curves" in tables
