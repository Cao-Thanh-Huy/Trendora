import time
import os
import logging
from typing import List, Dict, Any
import duckdb
from filelock import FileLock

from core_engine.connectors.okx_client import fetch_okx_candles
from core_engine.storage.sqlite_conn import get_sqlite_conn

logger = logging.getLogger(__name__)

PIPELINE_DB_PATH = os.path.join(os.path.dirname(__file__), '../../data/pipeline_state.db')
DUCKDB_PATH = os.path.join(os.path.dirname(__file__), '../../data/market_data.duckdb')

def get_watermark(source: str) -> int:
    conn = get_sqlite_conn(PIPELINE_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT last_ts FROM pipeline_state WHERE source = ?", (source,))
    row = cursor.fetchone()
    conn.close()
    if row:
        return row[0]
    return 0

def update_watermark(source: str, last_ts: int):
    conn = get_sqlite_conn(PIPELINE_DB_PATH)
    conn.execute("""
        INSERT INTO pipeline_state (source, last_ts)
        VALUES (?, ?)
        ON CONFLICT(source) DO UPDATE SET last_ts=excluded.last_ts
    """, (source, last_ts))
    conn.commit()
    conn.close()

def log_job(job_name: str, start_ts: int, end_ts: int, status: str, message: str):
    conn = get_sqlite_conn(PIPELINE_DB_PATH)
    conn.execute("""
        INSERT INTO job_logs (job_name, start_ts, end_ts, status, message)
        VALUES (?, ?, ?, ?, ?)
    """, (job_name, start_ts, end_ts, status, message))
    conn.commit()
    conn.close()

def save_candles_to_duckdb(candles: List[Dict[str, Any]]):
    if not candles:
        return
    
    os.makedirs(os.path.dirname(DUCKDB_PATH), exist_ok=True)
    conn = duckdb.connect(DUCKDB_PATH)
    
    # ON CONFLICT DO NOTHING requires DuckDB >= 0.10.0 and proper syntax
    # Since we defined ts as PRIMARY KEY in init_all_storage.py, we can use INSERT OR IGNORE or INSERT ... ON CONFLICT
    
    # We will use INSERT OR IGNORE INTO raw_ohlcv_m1
    try:
        conn.execute("BEGIN TRANSACTION")
        conn.executemany("""
            INSERT OR IGNORE INTO raw_ohlcv_m1 (ts, open, high, low, close, volume)
            VALUES (?, ?, ?, ?, ?, ?)
        """, [(c["ts"], c["open"], c["high"], c["low"], c["close"], c["volume"]) for c in candles])
        conn.execute("COMMIT")
    except Exception as e:
        conn.execute("ROLLBACK")
        raise e
    finally:
        conn.close()

def ingest_new_candles():
    start_time = int(time.time() * 1000)
    source = "okx_btc_usdt_m1"
    try:
        last_ts = get_watermark(source)
        
        # If no last_ts, backfill 90 days
        if last_ts == 0:
            logger.info("No watermark found, starting 90 days backfill")
            last_ts = start_time - 90 * 24 * 60 * 60 * 1000
            
        current_ts = start_time
        
        # Fetching loop
        total_fetched = 0
        while last_ts < current_ts:
            # We fetch candles newer than last_ts (so 'before' last_ts according to normal timeline, but OKX uses 'after' for older, and 'before' for newer?)
            # Wait, OKX API: 'after' requests older data, 'before' requests newer data.
            # So to go forward in time from last_ts, we need before=last_ts ? No, before=last_ts will return newer data than last_ts.
            # But the API returns the latest data first. 
            # If we want to backfill from last_ts to current_ts, we should fetch from current_ts backwards until last_ts.
            
            # Let's fetch from current_ts backwards.
            candles = fetch_okx_candles(after_ts=current_ts)
            
            if not candles:
                break
                
            # OKX returns desc by timestamp (newest first)
            # Filter candles >= last_ts
            valid_candles = [c for c in candles if c["ts"] > last_ts]
            
            if not valid_candles:
                break
                
            save_candles_to_duckdb(valid_candles)
            total_fetched += len(valid_candles)
            
            # Update current_ts to the oldest valid candle fetched to continue backwards
            oldest_ts = candles[-1]["ts"]
            current_ts = oldest_ts
            
            # Update watermark safely? Wait, if we are going backwards, we shouldn't update watermark until we are done, or we update it to the max we've seen.
            # Let's just update watermark to start_time once done.
            time.sleep(0.2)
            
        # Update watermark to the time we started the ingestion
        update_watermark(source, start_time)
        
        end_time = int(time.time() * 1000)
        log_job("okx_ingest", start_time, end_time, "success", f"Fetched {total_fetched} candles")
        logger.info(f"Ingestion successful, fetched {total_fetched} candles")
    except Exception as e:
        logger.error(f"Ingestion failed: {e}")
        end_time = int(time.time() * 1000)
        log_job("okx_ingest", start_time, end_time, "failed", str(e))
