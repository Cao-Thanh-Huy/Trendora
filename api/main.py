import sys
import os
import traceback
import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, BackgroundTasks, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler
import duckdb

from core_engine.storage.init_all_storage import init_db
from core_engine.storage.duckdb_conn import get_duckdb_conn
import requests
from core_engine.storage.sqlite_conn import get_sqlite_conn
from core_engine.connectors.ingest import ingest_new_candles
from core_engine.datahub.compute_features import compute_features_m1, compute_labels_m1, compute_experimental_feature
from core_engine.predict.predict_service import run_predict
from core_engine.models.trainer import run_train_all_job, train_all_models
from core_engine.jobs.weekly_pipeline import run_weekly_pipeline
from core_engine.trading_engine.execution import execute_open_position, execute_close_position
from pydantic import BaseModel


class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception:
                pass

manager = ConnectionManager()

def run_close_position_job():
    try:
        execute_close_position("BTC-USDT")
        print("Close position job executed successfully.")
    except Exception as e:
        print(f"Close position job failed: {e}", file=sys.stderr)
        traceback.print_exc(file=sys.stderr)

def run_pipeline_job():
    try:
        ingest_new_candles()
        compute_features_m1()
        compute_labels_m1()
        run_predict()
        
        sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT direction, confidence, timestamp FROM final_signals ORDER BY timestamp DESC LIMIT 1")
        row = cursor.fetchone()
        conn.close()
        
        if row:
            latest_signal = {
                "direction": row[0],
                "confidence": row[1],
                "timestamp": row[2]
            }
            asyncio.run(manager.broadcast(latest_signal))
            
            # Execute open position
            direction_str = str(row[0]).lower()
            if direction_str in ("1", "1.0"):
                direction_int = 1
            elif direction_str in ("-1", "-1.0"):
                direction_int = -1
            else:
                direction_int = 0
            
            confidence = float(row[1]) if row[1] is not None else 0.0
            
            try:
                execute_open_position("BTC-USDT", direction_int, confidence)
                print(f"Open position executed for BTC-USDT: direction={direction_int}, confidence={confidence}")
            except Exception as ex:
                print(f"Failed to execute open position: {ex}", file=sys.stderr)
            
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
        
        from core_engine.feature_selector.optimizer import process_feature_selector_jobs
        scheduler.add_job(process_feature_selector_jobs, 'interval', seconds=10, id="feature_selector_jobs", replace_existing=True)
        scheduler.add_job(run_pipeline_job, 'cron', minute=0)
        scheduler.add_job(run_close_position_job, 'cron', minute=59, second=55)
        scheduler.add_job(run_weekly_pipeline, 'cron', day_of_week='sun', hour=0, minute=0, id="run_weekly_pipeline", replace_existing=True)
        scheduler.start()
        print("Scheduler started.")
    except Exception as e:
        print(f"Failed to initialize database or scheduler: {e}", file=sys.stderr)
        traceback.print_exc(file=sys.stderr)
    
    yield
    
    # Shutdown execution
    scheduler.shutdown()

from api.routes.backtest_routes import router as backtest_router
from api.routes.promotion_routes import router as promotion_router

app = FastAPI(lifespan=lifespan)
app.include_router(backtest_router)
app.include_router(promotion_router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.websocket("/ws/live")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT direction, confidence, timestamp FROM final_signals ORDER BY timestamp DESC LIMIT 1")
        row = cursor.fetchone()
        conn.close()
        if row:
            latest_signal = {
                "direction": row[0],
                "confidence": row[1],
                "timestamp": row[2]
            }
            await websocket.send_json(latest_signal)
            
        while True:
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        manager.disconnect(websocket)
        print(f"WebSocket error: {e}", file=sys.stderr)

@app.get("/api/ping")
async def ping():
    return {"status": "connected"}

@app.get("/api/health")
def get_health():
    db_status = "ok"
    try:
        conn = get_duckdb_conn(read_only=True)
        conn.execute("SELECT 1")
    except Exception as e:
        print(f"DB Health error: {e}", file=sys.stderr)
        db_status = "error"
        
    okx_status = "ok"
    try:
        # Simple ping to okx
        resp = requests.get("https://www.okx.com/api/v5/public/time", timeout=3, verify=False)
        if resp.status_code != 200:
            okx_status = "error"
    except Exception as e:
        print(f"OKX Health error: {e}", file=sys.stderr)
        okx_status = "error"
        
    return {"database": db_status, "okx_api": okx_status}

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

@app.get("/api/jobs/{job_id}")
async def get_job_status_api(job_id: str):
    from core_engine.models.registry import get_job_status
    try:
        job = get_job_status(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found")
        return job.model_dump()
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/dashboard/final_signal")
async def get_final_signal():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
    try:
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT direction, confidence, timestamp FROM final_signals ORDER BY timestamp DESC LIMIT 1")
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

@app.get("/api/models/{model_id}/stats")
async def get_model_stats(model_id: str):
    from core_engine.models.registry import REGISTRY_DB_PATH
    from contextlib import closing
    try:
        with closing(get_sqlite_conn(REGISTRY_DB_PATH, read_only=True)) as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT model_id, timestamp, rolling_accuracy_7d, total_trades, net_profit_after_fee 
                FROM prediction_stats 
                WHERE model_id = ? 
                ORDER BY timestamp DESC
            """, (model_id,))
            rows = cursor.fetchall()
        stats = []
        for r in rows:
            stats.append({
                "model_id": r[0],
                "timestamp": r[1],
                "rolling_accuracy_7d": r[2],
                "total_trades": r[3],
                "net_profit_after_fee": r[4]
            })
        return {"data": stats}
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

@app.get("/api/predictions/stats/summary")
async def get_predictions_stats_summary():
    from core_engine.models.registry import REGISTRY_DB_PATH
    from contextlib import closing
    try:
        with closing(get_sqlite_conn(REGISTRY_DB_PATH, read_only=True)) as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT ps.rolling_accuracy_7d, ps.total_trades, ps.net_profit_after_fee 
                FROM prediction_stats ps
                JOIN models m ON ps.model_id = m.id
                WHERE m.status = 'active'
                ORDER BY ps.timestamp DESC
                LIMIT 1
            """)
            row = cursor.fetchone()
            if not row:
                cursor.execute("""
                    SELECT rolling_accuracy_7d, total_trades, net_profit_after_fee 
                    FROM prediction_stats 
                    ORDER BY rolling_accuracy_7d DESC, timestamp DESC
                    LIMIT 1
                """)
                row = cursor.fetchone()
                
            if row:
                return {
                    "rolling_accuracy_7d": row[0],
                    "total_trades": row[1],
                    "net_profit_after_fee": row[2]
                }
            else:
                return {
                    "rolling_accuracy_7d": 0,
                    "total_trades": 0,
                    "net_profit_after_fee": 0
                }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/models/train_all")
async def trigger_model_train():
    scheduler.add_job(run_train_all_job, 'date')
    return {"status": "training_started"}

@app.post("/api/pipeline/trigger")
async def trigger_pipeline():
    scheduler.add_job(run_pipeline_job, 'date')
    return {"status": "pipeline_triggered"}

@app.get("/api/models/train_status")
async def get_train_status():
    status_path = os.path.join(os.path.dirname(__file__), '../data/train_status.json')
    if not os.path.exists(status_path):
        return {"status": "not_started"}
    try:
        import json
        with open(status_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/models/{model_id}/force_promote")
async def force_promote_model_endpoint(model_id: str):
    from core_engine.models.registry import force_promote_model
    try:
        force_promote_model(model_id)
        return {"status": "success", "message": f"Model {model_id} has been force promoted to active."}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/models/metrics_comparison")
async def get_metrics_comparison():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
    try:
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT id, metrics_json FROM models")
        rows = cursor.fetchall()
        conn.close()
        comparison = []
        import json
        for r in rows:
            try:
                metrics = json.loads(r[1])
                overall = metrics.get("overall", {})
                comparison.append({
                    "id": r[0],
                    "accuracy": overall.get("accuracy", 0),
                    "f1_macro": overall.get("f1_macro", 0),
                    "sharpe_ratio": overall.get("sharpe_ratio", 0),
                    "combined_score": overall.get("combined_score", 0)
                })
            except Exception:
                continue
        return {"data": comparison}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/feature_selector/study_progress")
async def get_study_progress():
    db_path = os.path.join(os.path.dirname(__file__), '../data/pipeline_state.db')
    try:
        from core_engine.storage.sqlite_conn import get_sqlite_conn
        conn = get_sqlite_conn(db_path, read_only=True)
        cursor = conn.cursor()
        cursor.execute("SELECT id, params, state, score, created_at, updated_at FROM feature_selector_jobs ORDER BY created_at DESC")
        rows = cursor.fetchall()
        conn.close()
        
        trials_data = []
        import json
        for idx, row in enumerate(rows):
            state_mapping = {
                "pending": "PENDING",
                "running": "RUNNING",
                "completed": "COMPLETE",
                "failed": "FAIL"
            }
            trials_data.append({
                "number": len(rows) - idx,
                "id": row[0],
                "params": row[1],
                "state": state_mapping.get(row[2], row[2]),
                "value": row[3],
                "datetime_start": row[4],
                "datetime_complete": row[5] if row[2] in ["completed", "failed"] else None
            })
            
        best_value = None
        if rows:
            completed_scores = [r[3] for r in rows if r[2] == "completed" and r[3] is not None]
            if completed_scores:
                best_value = max(completed_scores)
                
        return {
            "n_trials": len(rows),
            "best_value": best_value,
            "trials": trials_data
        }
    except Exception as e:
        return {"n_trials": 0, "best_value": None, "trials": [], "error": str(e)}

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
                "eval_score": fs.eval_score,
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

class FeatureSelectorRunRequest(BaseModel):
    selected_features: dict

@app.get("/api/feature_selector/available_features")
async def get_available_features():
    from core_engine.storage.sqlite_conn import get_sqlite_conn
    db_path = os.path.join(os.path.dirname(__file__), '../data/pipeline_state.db')
    
    # Static definitions
    features_def = {
        "base": {"name": "Base Features (OHLCV)", "options": ["open", "high", "low", "close", "volume"], "type": "base"},
        "rsi": {"name": "Relative Strength Index (RSI)", "options": [7, 14, 21, 28, 30, 42], "type": "indicator"},
        "ema": {"name": "Exponential Moving Average (EMA)", "options": [9, 12, 20, 26, 50, 100, 200], "type": "indicator"}
    }
    
    try:
        conn = get_sqlite_conn(db_path, read_only=True)
        cursor = conn.cursor()
        cursor.execute("SELECT feature_name, avg_score FROM feature_performance")
        rows = cursor.fetchall()
        conn.close()
        scores_map = {r[0]: r[1] for r in rows}
    except Exception:
        scores_map = {}
        
    result = []
    for f_id, f_data in features_def.items():
        score = scores_map.get(f_id, 0.0)
        if score >= 0.52:
            color = "green"
        elif score >= 0.50:
            color = "yellow"
        else:
            color = "red"
            
        result.append({
            "id": f_id,
            "name": f_data["name"],
            "options": f_data["options"],
            "type": f_data["type"],
            "score": score,
            "color": color
        })
        
    result.sort(key=lambda x: x["score"], reverse=True)
    return {"data": result}

@app.post("/api/feature_selector/run")
async def trigger_feature_selector(request: FeatureSelectorRunRequest, background_tasks: BackgroundTasks):
    import json
    import uuid
    from datetime import datetime
    import itertools
    from filelock import FileLock
    from core_engine.storage.sqlite_conn import get_sqlite_conn
    db_path = os.path.join(os.path.dirname(__file__), '../data/pipeline_state.db')
    lock_path = db_path + ".lock"
    
    valid_features = {k: v for k, v in request.selected_features.items() if isinstance(v, list) and len(v) > 0}
    
    if "base" in valid_features:
        # We don't want itertools.product to expand the base features list.
        # We want the entire list to be treated as a single parameter choice for the trial.
        valid_features["base"] = [valid_features["base"]]
        
    keys = list(valid_features.keys())
    values = list(valid_features.values())
    
    grid = []
    for combination in itertools.product(*values):
        params = dict(zip(keys, combination))
        grid.append(params)
            
    with FileLock(lock_path, timeout=30):
        conn = get_sqlite_conn(db_path)
        cursor = conn.cursor()
        
        cursor.execute("SELECT params, state FROM feature_selector_jobs")
        existing_rows = cursor.fetchall()
        
        existing_combinations = []
        for r in existing_rows:
            if r[1] in ["completed", "pending", "running"]:
                try:
                    existing_combinations.append(json.loads(r[0]))
                except:
                    pass
                    
        added = 0
        for params in grid:
            if params not in existing_combinations:
                job_id = str(uuid.uuid4())
                created_at = datetime.utcnow().isoformat()
                cursor.execute(
                    "INSERT INTO feature_selector_jobs (id, params, state, created_at) VALUES (?, ?, ?, ?)",
                    (job_id, json.dumps(params), "pending", created_at)
                )
                added += 1
                
        conn.commit()
        conn.close()
        
    return {"status": "Job triggered", "new_jobs_added": added, "grid": grid, "existing": existing_combinations}

@app.get("/api/aggregator/config")
async def get_aggregator_config():
    try:
        import yaml
        config_path = os.path.join(os.path.dirname(__file__), '../config.yaml')
        if os.path.exists(config_path):
            with open(config_path, 'r') as f:
                config = yaml.safe_load(f)
                return config.get('aggregator', {})
        return {}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/aggregator/current_weights")
async def get_aggregator_weights():
    try:
        from core_engine.aggregator.ensemble import compute_weights
        weights = compute_weights()
        return {"data": weights}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/aggregator/final_signals")
async def get_aggregator_final_signals():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
    try:
        conn = get_sqlite_conn(sqlite_path)
        cursor = conn.cursor()
        cursor.execute("SELECT timestamp, direction, confidence, contributing_models_json, weights_used_json FROM final_signals ORDER BY timestamp DESC LIMIT 100")
        rows = cursor.fetchall()
        conn.close()
        signals = []
        for r in rows:
            signals.append({
                "timestamp": r[0],
                "direction": r[1],
                "confidence": r[2],
                "contributing_models_json": r[3],
                "weights_used_json": r[4]
            })
        return {"data": signals}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/paper_trades")
async def get_paper_trades():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
    try:
        from contextlib import closing
        with closing(get_sqlite_conn(sqlite_path)) as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT id, symbol, side, size, fill_price, timestamp FROM paper_trades ORDER BY timestamp DESC LIMIT 50")
            rows = cursor.fetchall()
            trades = [{"order_id": r[0], "symbol": r[1], "side": r[2], "size": r[3], "fill_price": r[4], "timestamp": r[5]} for r in rows]
            return {"data": trades}
    except Exception as e:
        if "no such table" in str(e).lower():
            return {"data": []}
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/execution/current_position")
async def get_current_position():
    sqlite_path = os.path.join(os.path.dirname(__file__), '../data/registry.db')
    try:
        from contextlib import closing
        with closing(get_sqlite_conn(sqlite_path, read_only=True)) as conn:
            cursor = conn.cursor()
            cursor.execute('''
                SELECT SUM(CASE WHEN side='BUY' THEN size ELSE -size END) 
                FROM paper_trades 
                WHERE symbol='BTC-USDT'
            ''')
            row = cursor.fetchone()
            net_size = row[0] if row and row[0] is not None else 0.0
            
            if net_size > 0:
                return {"position": "LONG", "size": net_size}
            elif net_size < 0:
                return {"position": "SHORT", "size": abs(net_size)}
            else:
                return {"position": "FLAT", "size": 0.0}
    except Exception as e:
        if "no such table" in str(e).lower():
            return {"position": "FLAT", "size": 0.0}
        raise HTTPException(status_code=500, detail=str(e))
