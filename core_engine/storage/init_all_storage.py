import os
from .duckdb_conn import get_duckdb_conn
from .sqlite_conn import get_sqlite_conn

def init_db():
    duck_conn = get_duckdb_conn()
    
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
    pipeline_conn.commit()
    pipeline_conn.close()

    # registry.db
    registry_db_path = os.path.join(os.path.dirname(__file__), '../../data/registry.db')
    registry_conn = get_sqlite_conn(registry_db_path)
    registry_conn.execute("""
        CREATE TABLE IF NOT EXISTS models (
            id TEXT PRIMARY KEY,
            status TEXT,
            last_trained BIGINT,
            best_params_json TEXT,
            metrics_json TEXT,
            artifact_path TEXT
        )
    """)
    registry_conn.execute("""
        CREATE TABLE IF NOT EXISTS predictions_raw (
            timestamp BIGINT,
            model_id TEXT,
            prediction TEXT,
            confidence DOUBLE,
            PRIMARY KEY (timestamp, model_id)
        )
    """)
    registry_conn.execute("""
        CREATE TABLE IF NOT EXISTS final_signals (
            timestamp BIGINT PRIMARY KEY,
            direction TEXT,
            confidence DOUBLE,
            contributing_models_json TEXT,
            weights_used_json TEXT
        )
    """)
    registry_conn.execute("""
        CREATE TABLE IF NOT EXISTS promotion_log (
            model_id TEXT,
            decision TEXT,
            improvement_pct DOUBLE,
            warning BOOLEAN,
            timestamp BIGINT
        )
    """)
    registry_conn.execute("""
        CREATE TABLE IF NOT EXISTS feature_sets (
            id TEXT PRIMARY KEY,
            version INTEGER,
            created_at BIGINT,
            epsilon DOUBLE,
            features_json TEXT,
            eval_score_json TEXT,
            is_active BOOLEAN
        )
    """)
    registry_conn.commit()
    registry_conn.close()
