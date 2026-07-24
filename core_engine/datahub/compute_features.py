import polars as pl
import os
import glob
import json
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.indicators.builder import parse_feature_json

FEATURE_DIR = os.path.join(os.path.dirname(__file__), '../../data/feature_sets')

def compute_features_m1():
    conn = get_duckdb_conn()
    
    if not os.path.exists(FEATURE_DIR):
        return
        
    json_files = glob.glob(os.path.join(FEATURE_DIR, "*.json"))
    if not json_files:
        return
        
    latest_json = max(json_files, key=os.path.getmtime)
    
    with open(latest_json, 'r') as f:
        feature_list = json.load(f)
        
    exprs = parse_feature_json(feature_list)
    
    query = "SELECT * FROM raw_ohlcv_m1 ORDER BY ts ASC"
    df_raw = conn.execute(query).pl()
    
    if len(df_raw) == 0:
        return
        
    df_insert = df_raw.with_columns(exprs)
    
    feature_names = [feat.get("name") for feat in feature_list]
    select_cols = ["ts"] + feature_names
    df_insert = df_insert.select(select_cols)
    
    conn.execute("DROP TABLE IF EXISTS features_m1")
    conn.execute("CREATE TABLE features_m1 AS SELECT * FROM df_insert")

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

def compute_experimental_feature(feature_name: str):
    conn = get_duckdb_conn()
    pass
