import os
from typing import Optional
from fastapi import APIRouter, HTTPException
from core_engine.storage.sqlite_conn import get_sqlite_conn
from core_engine.models.registry import REGISTRY_DB_PATH

router = APIRouter(prefix="/api", tags=["promotions"])

def _fetch_promotion_logs(model_id: Optional[str] = None, limit: int = 100):
    db_path = os.path.abspath(REGISTRY_DB_PATH)
    if not os.path.exists(db_path):
        return []
    
    conn = get_sqlite_conn(db_path, read_only=True)
    cursor = conn.cursor()
    
    if model_id:
        cursor.execute("""
            SELECT id, model_id, date, status, reason, win_rate_old, win_rate_new, improvement_pct, warning, timestamp
            FROM promotion_logs
            WHERE model_id = ?
            ORDER BY timestamp DESC
        """, (model_id,))
    else:
        cursor.execute("""
            SELECT id, model_id, date, status, reason, win_rate_old, win_rate_new, improvement_pct, warning, timestamp
            FROM promotion_logs
            ORDER BY timestamp DESC
            LIMIT ?
        """, (limit,))
        
    rows = cursor.fetchall()
    conn.close()
    
    logs = []
    for r in rows:
        logs.append({
            "id": r[0],
            "model_id": r[1],
            "date": r[2],
            "status": r[3],
            "reason": r[4] or "",
            "win_rate_old": float(r[5]) if r[5] is not None else 0.0,
            "win_rate_new": float(r[6]) if r[6] is not None else 0.0,
            "improvement_pct": float(r[7]) if r[7] is not None else 0.0,
            "warning": bool(r[8]),
            "timestamp": r[9]
        })
    return logs

@router.get("/models/{model_id}/promotion_logs")
async def get_model_promotion_logs(model_id: str):
    try:
        logs = _fetch_promotion_logs(model_id=model_id)
        return {
            "model_id": model_id,
            "data": logs
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/promotions")
async def get_global_promotions():
    try:
        logs = _fetch_promotion_logs(model_id=None, limit=100)
        return {
            "data": logs
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
