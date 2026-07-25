import polars as pl
import os
import glob
import json
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.indicators.builder import parse_feature_json

from core_engine.models.registry import get_active_feature_set

def compute_features_m1():
    conn = get_duckdb_conn()
    active_fs = get_active_feature_set()
    
    if not active_fs:
        return
        
    feature_list = [f.model_dump() for f in active_fs.features]
    exprs = parse_feature_json(feature_list)
    
    query = "SELECT * FROM raw_ohlcv_m1 ORDER BY ts ASC"
    df_raw = conn.execute(query).pl()
    
    if len(df_raw) == 0:
        return
        
    df_insert = df_raw.with_columns(exprs)
    
    feature_names = [feat.get("name") for feat in feature_list]
    select_cols = ["ts"] + feature_names
    df_insert = df_insert.select(select_cols).with_columns(pl.col("ts").cast(pl.Int64))
    
    conn.execute("DROP TABLE IF EXISTS features_m1")
    
    create_table_sql = f"CREATE TABLE features_m1 (ts BIGINT PRIMARY KEY, "
    for name in feature_names:
        create_table_sql += f"{name} DOUBLE, "
    create_table_sql = create_table_sql.rstrip(", ") + ")"
    conn.execute(create_table_sql)
    
    conn.execute("INSERT INTO features_m1 SELECT * FROM df_insert")

def compute_labels_m1():
    conn = get_duckdb_conn()
    
    query = "SELECT ts, close FROM raw_ohlcv_m1 ORDER BY ts ASC"
    df_raw = conn.execute(query).pl()
    
    if len(df_raw) == 0:
        return
        
    df_raw = df_raw.with_columns([
        pl.col("close").shift(-60).alias("close_future")
    ])
    
    df_raw = df_raw.with_columns([
        ((pl.col("close_future") - pl.col("close")) / pl.col("close")).alias("pct_change")
    ])
    
    df_raw = df_raw.with_columns([
        pl.when(pl.col("pct_change") > 0).then(pl.lit("up")).otherwise(pl.lit("down")).alias("direction")
    ])
    
    df_new = df_raw.drop_nulls(subset=["pct_change"])
    
    if len(df_new) > 0:
        df_insert = df_new.select(["ts", "pct_change", "direction"])
        conn.execute("""
            INSERT INTO labels_m1 (ts, pct_change, direction)
            SELECT ts, pct_change, direction FROM df_insert
            ON CONFLICT (ts) DO UPDATE SET 
                pct_change = excluded.pct_change,
                direction = excluded.direction
        """)

def compute_experimental_feature(feature_name: str, indicator: str, params: dict, replace_existing: bool = False):
    conn = get_duckdb_conn()
    
    # Check if exists
    exist = conn.execute("SELECT 1 FROM features_experimental WHERE feature_name = ? LIMIT 1", (feature_name,)).fetchone()
    if exist and not replace_existing:
        return "exists_and_no_replace"
        
    query = "SELECT * FROM raw_ohlcv_m1 ORDER BY ts ASC"
    df_raw = conn.execute(query).pl()
    if len(df_raw) == 0:
        raise ValueError("No raw data available")
        
    from core_engine.indicators.builder import parse_feature_json
    exprs = parse_feature_json([{"name": feature_name, "fn": indicator, "params": params}])
    
    df_new = df_raw.with_columns(exprs)
    
    # Check for nulls (User constraint)
    null_count = df_new.select(pl.col(feature_name).is_null().sum()).item()
    if null_count > 0:
        raise ValueError(f"Indicator computation resulted in {null_count} null values. Check history length.")
        
    df_insert = df_new.select(["ts", feature_name])
    
    # Insert (delete old first if replace)
    if exist and replace_existing:
        conn.execute("DELETE FROM features_experimental WHERE feature_name = ?", (feature_name,))
        
    # Unpivot directly for insert
    for row in df_insert.iter_rows(named=True):
        conn.execute(
            "INSERT INTO features_experimental (ts, feature_name, value) VALUES (?, ?, ?)",
            (row["ts"], feature_name, row[feature_name])
        )
    return "success"
