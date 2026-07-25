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
from core_engine.predict.predict_service import run_predict
from core_engine.models.lightgbm_model import train_model
from pydantic import BaseModel

def run_pipeline_job():
    try:
        ingest_new_candles()
        compute_features_m1()
        compute_labels_m1()
        run_predict()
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
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"],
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

@app.get("/api/datahub/tables/{table_name}")
async def get_datahub_table(table_name: str):
    valid_tables = ["raw_ohlcv_m1", "features_m1", "labels_m1", "features_experimental"]
    if table_name not in valid_tables:
        raise HTTPException(status_code=400, detail="Invalid table name")
    
    try:
        conn = get_duckdb_conn()
        if table_name == "features_experimental":
            query = """
                SELECT * FROM (
                    PIVOT features_experimental ON feature_name USING first(value) GROUP BY ts
                ) ORDER BY ts DESC LIMIT 100
            """
        else:
            query = f"SELECT * FROM {table_name} ORDER BY ts DESC LIMIT 100"
            
        df = conn.execute(query).pl()
        data = df.to_dicts()
        import math
        for row in data:
            for k, v in row.items():
                if isinstance(v, float) and math.isnan(v):
                    row[k] = None
        return {"data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class ExperimentalFeatureRequest(BaseModel):
    feature_name: str
    indicator: str
    params: dict
    replace_existing: bool = False

@app.post("/api/features/experimental")
async def add_experimental_feature(request: ExperimentalFeatureRequest):
    try:
        result = compute_experimental_feature(
            request.feature_name, request.indicator, request.params, request.replace_existing
        )
        if result == "exists_and_no_replace":
            raise HTTPException(status_code=409, detail="Feature already exists. Replace?")
        return {"status": "success", "feature": request.feature_name}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/features/experimental/{feature_name}")
async def delete_experimental_feature(feature_name: str):
    try:
        conn = get_duckdb_conn()
        conn.execute("DELETE FROM features_experimental WHERE feature_name = ?", (feature_name,))
        return {"status": "success"}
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

@app.get("/api/dashboard/final_signal")
async def get_final_signal():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
    try:
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT prediction, confidence, timestamp FROM predictions_raw ORDER BY timestamp DESC LIMIT 1")
        row = cursor.fetchone()
        conn.close()
        if not row:
            return {"direction": "flat", "confidence": 0.0, "timestamp": 0}
        direction = row[0]
        confidence = row[1]
        timestamp = row[2]
        return {"direction": direction, "confidence": confidence, "timestamp": timestamp}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/models")
async def get_models():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
    try:
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT id, status, last_trained, best_params_json, metrics_json, artifact_path FROM models")
        rows = cursor.fetchall()
        conn.close()
        models = []
        for r in rows:
            models.append({
                "id": r[0],
                "status": r[1],
                "last_trained": r[2],
                "best_params_json": r[3],
                "metrics_json": r[4],
                "artifact_path": r[5]
            })
        return {"data": models}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/predictions/history")
async def get_predictions_history():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
    try:
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT timestamp, model_id, prediction, confidence FROM predictions_raw ORDER BY timestamp DESC LIMIT 100")
        rows = cursor.fetchall()
        conn.close()
        predictions = []
        for r in rows:
            predictions.append({
                "timestamp": r[0],
                "model_id": r[1],
                "prediction": r[2],
                "confidence": r[3]
            })
        return {"data": predictions}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/models/train")
async def trigger_model_train(background_tasks: BackgroundTasks):
    background_tasks.add_task(train_model)
    return {"status": "Job triggered"}

@app.get("/api/feature_selector/study_progress")
async def get_study_progress():
    db_path = os.path.join(os.path.dirname(__file__), '../data/optuna_studies.db')
    if not os.path.exists(db_path):
        return {"n_trials": 0, "best_value": None}
    
    import optuna
    try:
        study = optuna.load_study(study_name="feature_selection", storage=f"sqlite:///{db_path}")
        return {
            "n_trials": len(study.trials),
            "best_value": study.best_value if study.best_trial else None
        }
    except Exception:
        return {"n_trials": 0, "best_value": None}

@app.get("/api/feature_selector/versions")
async def get_feature_versions():
    from core_engine.models.registry import get_all_feature_sets
    try:
        fs_list = get_all_feature_sets()
        versions = []
        for fs in fs_list:
            versions.append({
                "version": str(fs.version),
                "features": [f.model_dump() for f in fs.features],
                "is_active": fs.is_active,
                "timestamp": fs.created_at
            })
        return {"data": versions}
    except Exception as e:
        return {"data": [], "error": str(e)}

@app.post("/api/feature_selector/set_active_version/{version}")
async def set_active_version(version: str):
    from core_engine.models.registry import set_active_feature_set
    try:
        set_active_feature_set(f"v{version}")
        return {"status": "success", "active_version": version}
    except Exception as e:
        return {"status": "error", "message": str(e)}

@app.post("/api/feature_selector/run")
async def trigger_feature_selector(background_tasks: BackgroundTasks):
    from core_engine.feature_selector.optimizer import run_feature_selection_study
    background_tasks.add_task(run_feature_selection_study, 10)
    return {"status": "Job triggered"}
