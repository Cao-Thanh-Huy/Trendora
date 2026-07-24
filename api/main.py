import sys
import os
import traceback
from contextlib import asynccontextmanager
from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler
import duckdb

from core_engine.storage.init_all_storage import init_db
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.storage.sqlite_conn import get_sqlite_conn
from core_engine.connectors.ingest import ingest_new_candles
from core_engine.datahub.compute_features import compute_features_m1, compute_labels_m1, compute_experimental_feature
from pydantic import BaseModel

def run_pipeline_job():
    try:
        ingest_new_candles()
        compute_features_m1()
        compute_labels_m1()
    except Exception as e:
        print(f"Pipeline job failed: {e}", file=sys.stderr)
        traceback.print_exc(file=sys.stderr)

scheduler = BackgroundScheduler()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup execution
    try:
        init_db()
        print("Database initialized successfully.")
        
        scheduler.add_job(run_pipeline_job, 'cron', minute=0)
        scheduler.start()
        print("Scheduler started.")
    except Exception as e:
        print(f"Failed to initialize database or scheduler: {e}", file=sys.stderr)
        traceback.print_exc(file=sys.stderr)
    
    yield
    
    # Shutdown execution
    scheduler.shutdown()

app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/ping")
async def ping():
    return {"status": "connected"}

@app.post("/api/jobs/trigger/okx-ingest")
async def trigger_okx_ingest(background_tasks: BackgroundTasks):
    background_tasks.add_task(run_pipeline_job)
    return {"status": "Job triggered"}

@app.get("/api/data/raw-ohlcv")
async def get_raw_ohlcv():
    try:
        conn = get_duckdb_conn()
        query = """
            SELECT r.ts, r.open, r.high, r.low, r.close, r.volume, 
                   f.rsi_14, f.ema_20, 
                   l.direction, l.pct_change 
            FROM raw_ohlcv_m1 r 
            LEFT JOIN features_m1 f ON r.ts = f.ts 
            LEFT JOIN labels_m1 l ON r.ts = l.ts 
            ORDER BY r.ts DESC LIMIT 100
        """
        res = conn.execute(query).fetchall()
        # Convert to list of dicts
        candles = [{"ts": r[0], "open": r[1], "high": r[2], "low": r[3], "close": r[4], "volume": r[5], "rsi_14": r[6], "ema_20": r[7], "direction": r[8], "pct_change": r[9]} for r in res]
        return {"data": candles}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class ExperimentalFeatureRequest(BaseModel):
    feature_name: str

@app.post("/api/features/experimental")
async def compute_experimental(request: ExperimentalFeatureRequest):
    try:
        compute_experimental_feature(request.feature_name)
        return {"status": "success", "feature": request.feature_name}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/jobs/logs")
async def get_jobs_logs():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/pipeline_state.db')
    try:
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT id, job_name, start_ts, end_ts, status, message FROM job_logs ORDER BY start_ts DESC LIMIT 50")
        rows = cursor.fetchall()
        conn.close()
        logs = [{"id": r[0], "job_name": r[1], "start_ts": r[2], "end_ts": r[3], "status": r[4], "message": r[5]} for r in rows]
        return {"data": logs}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

