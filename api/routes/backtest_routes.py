import math
from datetime import datetime
from fastapi import APIRouter, HTTPException, Query
from core_engine.storage.duckdb_conn import get_duckdb_conn, init_duckdb

router = APIRouter(prefix="/api/backtest", tags=["backtest"])

@router.get("/equity")
async def get_backtest_equity(model_id: str = Query(..., description="Model ID to query equity curve for")):
    try:
        conn = get_duckdb_conn()
        init_duckdb(conn)
        
        query = """
            SELECT timestamp, equity, drawdown
            FROM backtest_equity_curves
            WHERE model_id = ?
            ORDER BY timestamp ASC
        """
        rows = conn.execute(query, [model_id]).fetchall()
        
        data = []
        for r in rows:
            ts_val = r[0]
            if isinstance(ts_val, datetime):
                ts_val = ts_val.isoformat()
            elif hasattr(ts_val, "isoformat"):
                ts_val = ts_val.isoformat()
            
            eq_val = float(r[1]) if r[1] is not None and not math.isnan(float(r[1])) else 0.0
            dd_val = float(r[2]) if r[2] is not None and not math.isnan(float(r[2])) else 0.0

            data.append({
                "timestamp": ts_val,
                "equity": eq_val,
                "drawdown": dd_val
            })
            
        return {
            "model_id": model_id,
            "data": data
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
