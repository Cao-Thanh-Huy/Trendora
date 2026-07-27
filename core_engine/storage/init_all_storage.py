import os
from .duckdb_conn import get_duckdb_conn, init_duckdb
from .sqlite_conn import get_sqlite_conn
from core_engine.models.registry import init_registry_db

def init_db():
    duck_conn = get_duckdb_conn()
    init_duckdb(duck_conn)
    
    # DuckDB tables
    duck_conn.execute("""
        CREATE TABLE IF NOT EXISTS raw_ohlcv_m1 (
            ts BIGINT PRIMARY KEY,
            open DOUBLE,
            high DOUBLE,
            low DOUBLE,
            close DOUBLE,
            volume DOUBLE
        )
    """)
    duck_conn.execute("""
        CREATE TABLE IF NOT EXISTS features_m1 (
            ts BIGINT PRIMARY KEY,
            rsi_14 DOUBLE,
            ema_20 DOUBLE,
            FOREIGN KEY(ts) REFERENCES raw_ohlcv_m1(ts)
        )
    """)
    duck_conn.execute("""
        CREATE TABLE IF NOT EXISTS features_experimental (
            ts BIGINT,
            feature_name TEXT,
            value DOUBLE
        )
    """)
    duck_conn.execute("""
        CREATE TABLE IF NOT EXISTS labels_m1 (
            ts BIGINT PRIMARY KEY,
            pct_change DOUBLE,
            direction TEXT,
            FOREIGN KEY(ts) REFERENCES raw_ohlcv_m1(ts)
        )
    """)

    # pipeline_state.db
    pipeline_db_path = os.path.join(os.path.dirname(__file__), '../../data/pipeline_state.db')
    pipeline_conn = get_sqlite_conn(pipeline_db_path)
    pipeline_conn.execute("""
        CREATE TABLE IF NOT EXISTS pipeline_state (
            source TEXT PRIMARY KEY,
            last_ts BIGINT NOT NULL
        )
    """)
    pipeline_conn.execute("""
        CREATE TABLE IF NOT EXISTS job_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            job_name TEXT,
            start_ts BIGINT,
            end_ts BIGINT,
            status TEXT,
            message TEXT
        )
    """)
    pipeline_conn.execute("""
        CREATE TABLE IF NOT EXISTS feature_selector_studies (
            id TEXT PRIMARY KEY,
            status TEXT,
            total_trials INTEGER,
            completed_trials INTEGER,
            failed_trials INTEGER,
            created_at TEXT,
            updated_at TEXT
        )
    """)
    pipeline_conn.execute("""
        CREATE TABLE IF NOT EXISTS feature_selector_jobs (
            id TEXT PRIMARY KEY,
            study_id TEXT,
            params TEXT,
            state TEXT,
            score REAL,
            error_msg TEXT,
            created_at TEXT,
            updated_at TEXT
        )
    """)
    pipeline_conn.execute("""
        CREATE TABLE IF NOT EXISTS feature_performance (
            feature_name TEXT PRIMARY KEY,
            avg_score REAL,
            total_trials INTEGER,
            last_updated TEXT
        )
    """)
    pipeline_conn.commit()
    pipeline_conn.close()

    # registry.db
    registry_db_path = os.path.join(os.path.dirname(__file__), '../../data/registry.db')
    init_registry_db(registry_db_path)

