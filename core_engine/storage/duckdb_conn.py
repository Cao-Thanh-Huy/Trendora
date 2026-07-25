import duckdb
import os

_conn = None

def get_duckdb_conn():
    global _conn
    if _conn is None:
        db_path = os.path.join(os.path.dirname(__file__), '../../data/market_data.duckdb')
        os.makedirs(os.path.dirname(db_path), exist_ok=True)
        _conn = duckdb.connect(db_path)
    return _conn

def init_duckdb(conn=None):
    if conn is None:
        conn = get_duckdb_conn()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS backtest_equity_curves (
            timestamp TIMESTAMP,
            model_id VARCHAR,
            equity DOUBLE,
            drawdown DOUBLE
        )
    """)
    return conn

