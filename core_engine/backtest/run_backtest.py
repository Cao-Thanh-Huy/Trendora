import os
import sqlite3
import logging
from typing import Optional, Tuple, Union
from datetime import datetime
import pandas as pd
import numpy as np

from core_engine.storage.duckdb_conn import get_duckdb_conn, init_duckdb

logger = logging.getLogger(__name__)

def _normalize_time(val):
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return val
    if isinstance(val, datetime):
        return val.timestamp() * 1000
    if isinstance(val, str):
        try:
            return float(val)
        except ValueError:
            dt = datetime.fromisoformat(val)
            return dt.timestamp() * 1000
    return val

def compute_backtest(
    model_id: str,
    start_time: Optional[Union[int, float, str, datetime]] = None,
    end_time: Optional[Union[int, float, str, datetime]] = None,
    initial_capital: float = 10000.0,
    fee: float = 0.0005,
    duck_conn=None,
    registry_db_path: Optional[str] = None
) -> Tuple[float, pd.DataFrame]:
    """
    Computes win rate and equity curve for a given model.
    Joins raw_ohlcv_m1 with predictions_raw, calculates returns, applies taker fees,
    and writes the equity curve to `backtest_equity_curves` in DuckDB.
    """
    if duck_conn is None:
        duck_conn = get_duckdb_conn()
        
    init_duckdb(duck_conn)

    # Check if predictions_raw table exists in duck_conn
    existing_tables = [t[0] for t in duck_conn.execute("SHOW TABLES").fetchall()]
    
    if "predictions_raw" not in existing_tables:
        if registry_db_path is None:
            registry_db_path = os.path.join(os.path.dirname(__file__), "../../data/registry.db")
        
        if os.path.exists(registry_db_path):
            try:
                s_conn = sqlite3.connect(registry_db_path)
                df_pred = pd.read_sql_query(
                    "SELECT timestamp, model_id, prediction, confidence FROM predictions_raw WHERE model_id = ?",
                    s_conn,
                    params=[model_id]
                )
                s_conn.close()
                duck_conn.register("predictions_raw", df_pred)
            except Exception as e:
                logger.warning(f"Failed to load predictions_raw from sqlite: {e}")
                # Create empty temp table in duckdb
                duck_conn.execute("""
                    CREATE TEMPORARY TABLE IF NOT EXISTS predictions_raw (
                        timestamp BIGINT,
                        model_id VARCHAR,
                        prediction VARCHAR,
                        confidence DOUBLE
                    )
                """)
        else:
            duck_conn.execute("""
                CREATE TEMPORARY TABLE IF NOT EXISTS predictions_raw (
                    timestamp BIGINT,
                    model_id VARCHAR,
                    prediction VARCHAR,
                    confidence DOUBLE
                )
            """)

    query = """
        SELECT
            c.ts,
            c.close,
            p.prediction
        FROM raw_ohlcv_m1 c
        LEFT JOIN predictions_raw p
            ON c.ts = p.timestamp AND p.model_id = ?
        WHERE 1=1
    """
    params = [model_id]

    norm_start = _normalize_time(start_time)
    if norm_start is not None:
        query += " AND c.ts >= ?"
        params.append(norm_start)

    norm_end = _normalize_time(end_time)
    if norm_end is not None:
        query += " AND c.ts <= ?"
        params.append(norm_end)

    query += " ORDER BY c.ts ASC"

    try:
        df = duck_conn.execute(query, params).df()
    except Exception as e:
        logger.error(f"Error querying market data and predictions: {e}")
        df = pd.DataFrame(columns=["ts", "close", "prediction"])

    if df.empty or len(df) < 1:
        empty_df = pd.DataFrame(columns=["timestamp", "model_id", "equity", "drawdown"])
        return 0.0, empty_df

    # Calculate Win Rate
    # Compare prediction at candle i against direction of candle i+1 (close[i+1] vs close[i])
    total_preds = 0
    correct_preds = 0

    closes = df["close"].to_numpy()
    preds = df["prediction"].to_numpy()

    for i in range(len(df) - 1):
        pred_i = preds[i]
        if pred_i is not None and not pd.isna(pred_i):
            total_preds += 1
            close_diff = closes[i + 1] - closes[i]
            if close_diff > 0:
                actual_dir = "up"
            elif close_diff < 0:
                actual_dir = "down"
            else:
                actual_dir = "flat"

            if str(pred_i).lower() == actual_dir:
                correct_preds += 1

    win_rate = float(correct_preds / total_preds) if total_preds > 0 else 0.0

    # Calculate Equity Curve
    dir_map = {"up": 1.0, "down": -1.0, "flat": 0.0}

    timestamps = df["ts"].tolist()
    equity_records = []
    
    current_equity = float(initial_capital)
    peak_equity = float(initial_capital)
    prev_pos = 0.0

    for i in range(len(df)):
        ts_i = timestamps[i]
        close_i = closes[i]
        pred_i = preds[i]

        pos_i = dir_map.get(str(pred_i).lower() if pred_i is not None and not pd.isna(pred_i) else "flat", 0.0)

        if i > 0:
            prev_close = closes[i - 1]
            price_ret = (close_i - prev_close) / prev_close if prev_close != 0 else 0.0
            strat_ret = prev_pos * price_ret
            current_equity *= (1.0 + strat_ret)

        # Apply trading fee on position change
        pos_change = abs(pos_i - prev_pos)
        fee_cost = current_equity * (pos_change * fee)
        current_equity -= fee_cost

        peak_equity = max(peak_equity, current_equity)
        drawdown = (peak_equity - current_equity) / peak_equity if peak_equity > 0 else 0.0

        equity_records.append({
            "timestamp": ts_i,
            "model_id": model_id,
            "equity": current_equity,
            "drawdown": drawdown
        })

        prev_pos = pos_i

    equity_df = pd.DataFrame(equity_records)
    
    if not equity_df.empty:
        # Convert timestamp to pandas datetime format for DuckDB TIMESTAMP compatibility if needed
        equity_df["timestamp"] = pd.to_datetime(equity_df["timestamp"], unit="ms", errors="coerce").fillna(
            pd.to_datetime(equity_df["timestamp"], errors="coerce")
        )

    # Persist to DuckDB backtest_equity_curves
    duck_conn.execute("DELETE FROM backtest_equity_curves WHERE model_id = ?", [model_id])
    if not equity_df.empty:
        duck_conn.register("df_equity_tmp", equity_df)
        duck_conn.execute("""
            INSERT INTO backtest_equity_curves (timestamp, model_id, equity, drawdown)
            SELECT timestamp, model_id, equity, drawdown FROM df_equity_tmp
        """)

    return win_rate, equity_df
