import polars as pl
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.indicators.polars_indicators import rsi, ema

def compute_features_m1():
    conn = get_duckdb_conn()
    
    query = "SELECT ts, close FROM raw_ohlcv_m1 ORDER BY ts ASC"
    df_raw = conn.execute(query).pl()
    
    if len(df_raw) == 0:
        return
        
    df_raw = df_raw.with_columns([
        rsi(df_raw, 14).alias("rsi_14"),
        ema(df_raw, 20).alias("ema_20")
    ])
    
    existing_ts = conn.execute("SELECT ts FROM features_m1").pl()
    
    df_new = df_raw.join(existing_ts, on="ts", how="anti")
    
    if len(df_new) > 0:
        df_insert = df_new.select(["ts", "rsi_14", "ema_20"])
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

def compute_experimental_feature(feature_name: str):
    conn = get_duckdb_conn()
    pass
