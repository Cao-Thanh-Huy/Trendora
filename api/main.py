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

scheduler = BackgroundScheduler()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup execution
    try:
        init_db()
        print("Database initialized successfully.")
        
        scheduler.add_job(ingest_new_candles, 'cron', minute=0)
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
    background_tasks.add_task(ingest_new_candles)
    return {"status": "Job triggered"}

@app.get("/api/data/raw-ohlcv")
async def get_raw_ohlcv():
    try:
        conn = get_duckdb_conn()
        res = conn.execute("SELECT ts, open, high, low, close, volume FROM raw_ohlcv_m1 ORDER BY ts DESC LIMIT 100").fetchall()
        # Convert to list of dicts
        candles = [{"ts": r[0], "open": r[1], "high": r[2], "low": r[3], "close": r[4], "volume": r[5]} for r in res]
        return {"data": candles}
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

