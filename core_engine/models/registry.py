import os
import json
import time
from pydantic import BaseModel, ConfigDict
from filelock import FileLock
from typing import List, Dict, Any, Optional
from core_engine.storage.sqlite_conn import get_sqlite_conn

REGISTRY_DB_PATH = os.path.join(os.path.dirname(__file__), '../../data/registry.db')
LOCK_PATH = REGISTRY_DB_PATH + ".lock"

class ModelMetadata(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    status: str
    last_trained: int
    best_params_json: str
    metrics_json: str
    artifact_path: str

class PredictionRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    timestamp: int
    model_id: str
    prediction: str
    confidence: float

class FinalSignalRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    timestamp: int
    direction: str
    confidence: float
    contributing_models_json: str
    weights_used_json: str

class FeatureItemDef(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str
    fn: str
    params: Dict[str, Any]

class FeatureSetDef(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    version: int
    created_at: int
    epsilon: float
    features: List[FeatureItemDef]
    eval_score: Dict[str, float]
    is_active: bool

class PromotionLogRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    model_id: str
    date: str
    status: str
    reason: str = ""
    win_rate_old: float = 0.0
    win_rate_new: float = 0.0
    improvement_pct: float = 0.0
    warning: bool = False
    timestamp: int

class JobStatusRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    type: str
    status: str
    progress: str
    error: str = ""
    timestamp: int

def init_registry_db(db_path: Optional[str] = None):
    path = db_path or REGISTRY_DB_PATH
    lock_p = path + ".lock" if db_path else LOCK_PATH
    with FileLock(lock_p, timeout=30):
        conn = get_sqlite_conn(path)
        cursor = conn.cursor()
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS models (
                id TEXT PRIMARY KEY,
                status TEXT,
                last_trained BIGINT,
                best_params_json TEXT,
                metrics_json TEXT,
                artifact_path TEXT
            )
        """)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS predictions_raw (
                timestamp BIGINT,
                model_id TEXT,
                prediction TEXT,
                confidence DOUBLE,
                PRIMARY KEY (timestamp, model_id)
            )
        """)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS final_signals (
                timestamp BIGINT PRIMARY KEY,
                direction TEXT,
                confidence DOUBLE,
                contributing_models_json TEXT,
                weights_used_json TEXT
            )
        """)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS promotion_logs (
                id TEXT PRIMARY KEY,
                model_id TEXT NOT NULL,
                date TEXT NOT NULL,
                status TEXT NOT NULL,
                reason TEXT,
                win_rate_old DOUBLE,
                win_rate_new DOUBLE,
                improvement_pct DOUBLE,
                warning INTEGER,
                timestamp BIGINT NOT NULL
            )
        """)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS feature_sets (
                id TEXT PRIMARY KEY,
                version INTEGER,
                created_at BIGINT,
                epsilon DOUBLE,
                features_json TEXT,
                eval_score_json TEXT,
                is_active BOOLEAN
            )
        """)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS job_status (
                id TEXT PRIMARY KEY,
                type TEXT,
                status TEXT,
                progress TEXT,
                error TEXT,
                timestamp BIGINT
            )
        """)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS prediction_stats (
                model_id TEXT,
                timestamp DATETIME,
                rolling_accuracy_7d REAL,
                total_trades INTEGER,
                net_profit_after_fee REAL
            )
        """)
        conn.commit()
        conn.close()

def get_active_models():
    conn = get_sqlite_conn(REGISTRY_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, status, last_trained, best_params_json, metrics_json, artifact_path FROM models WHERE status = 'active'")
    rows = cursor.fetchall()
    conn.close()
    
    models = []
    for row in rows:
        models.append(ModelMetadata(
            id=row[0],
            status=row[1],
            last_trained=row[2],
            best_params_json=row[3],
            metrics_json=row[4],
            artifact_path=row[5]
        ))
    return models

def get_all_models() -> List[ModelMetadata]:
    conn = get_sqlite_conn(REGISTRY_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, status, last_trained, best_params_json, metrics_json, artifact_path FROM models")
    rows = cursor.fetchall()
    conn.close()
    
    models = []
    for row in rows:
        models.append(ModelMetadata(
            id=row[0],
            status=row[1],
            last_trained=row[2],
            best_params_json=row[3],
            metrics_json=row[4],
            artifact_path=row[5]
        ))
    return models

def save_model_metadata(metadata: ModelMetadata):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        conn.execute("""
            INSERT OR REPLACE INTO models (id, status, last_trained, best_params_json, metrics_json, artifact_path)
            VALUES (?, ?, ?, ?, ?, ?)
        """, (metadata.id, metadata.status, metadata.last_trained, metadata.best_params_json, metadata.metrics_json, metadata.artifact_path))
        conn.commit()
        conn.close()

def save_predictions(timestamp: int, results: list[PredictionRecord]):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        cursor = conn.cursor()
        for res in results:
            if res.timestamp != timestamp:
                continue
            cursor.execute("""
                INSERT OR REPLACE INTO predictions_raw (timestamp, model_id, prediction, confidence)
                VALUES (?, ?, ?, ?)
            """, (res.timestamp, res.model_id, res.prediction, res.confidence))
        conn.commit()
        conn.close()

def save_final_signal(record: FinalSignalRecord):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        conn.execute("""
            INSERT OR REPLACE INTO final_signals (timestamp, direction, confidence, contributing_models_json, weights_used_json)
            VALUES (?, ?, ?, ?, ?)
        """, (record.timestamp, record.direction, record.confidence, record.contributing_models_json, record.weights_used_json))
        conn.commit()
        conn.close()

def save_feature_set(fs: FeatureSetDef):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        if fs.is_active:
            conn.execute("UPDATE feature_sets SET is_active = 0")
        conn.execute("""
            INSERT OR REPLACE INTO feature_sets (id, version, created_at, epsilon, features_json, eval_score_json, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (fs.id, fs.version, fs.created_at, fs.epsilon, json.dumps([f.model_dump() for f in fs.features]), json.dumps(fs.eval_score), fs.is_active))
        conn.commit()
        conn.close()

def get_active_feature_set() -> Optional[FeatureSetDef]:
    conn = get_sqlite_conn(REGISTRY_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, version, created_at, epsilon, features_json, eval_score_json, is_active FROM feature_sets WHERE is_active = 1 LIMIT 1")
    row = cursor.fetchone()
    conn.close()
    if row:
        return FeatureSetDef(id=row[0], version=row[1], created_at=row[2], epsilon=row[3], features=json.loads(row[4]), eval_score=json.loads(row[5]), is_active=bool(row[6]))
    return None

def get_all_feature_sets() -> List[FeatureSetDef]:
    conn = get_sqlite_conn(REGISTRY_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT id, version, created_at, epsilon, features_json, eval_score_json, is_active FROM feature_sets ORDER BY version DESC")
    rows = cursor.fetchall()
    conn.close()
    res = []
    for row in rows:
        res.append(FeatureSetDef(id=row[0], version=row[1], created_at=row[2], epsilon=row[3], features=json.loads(row[4]), eval_score=json.loads(row[5]), is_active=bool(row[6])))
    return res

def set_active_feature_set(version_id: str):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        conn.execute("UPDATE feature_sets SET is_active = 0")
        conn.execute("UPDATE feature_sets SET is_active = 1 WHERE id = ?", (version_id,))
        conn.commit()
        conn.close()

def insert_training_placeholder(model_id: str):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO models (id, status, last_trained, best_params_json, metrics_json, artifact_path)
            VALUES (?, 'TRAINING', 0, '{}', '{}', '')
            ON CONFLICT(id) DO UPDATE SET status='TRAINING'
        """, (model_id,))
        conn.commit()
        conn.close()

def update_model_status(model_id: str, status: str):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        cursor = conn.cursor()
        cursor.execute("UPDATE models SET status=? WHERE id=?", (status, model_id))
        conn.commit()
        conn.close()

def save_promotion_log(record: PromotionLogRecord):
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        cursor = conn.cursor()
        cursor.execute("""
            INSERT OR REPLACE INTO promotion_logs (id, model_id, date, status, reason, win_rate_old, win_rate_new, improvement_pct, warning, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (record.id, record.model_id, record.date, record.status, record.reason, record.win_rate_old, record.win_rate_new, record.improvement_pct, int(record.warning), record.timestamp))
        conn.commit()
        conn.close()

def get_promotion_logs(model_id: Optional[str] = None) -> List[PromotionLogRecord]:
    conn = get_sqlite_conn(REGISTRY_DB_PATH)
    cursor = conn.cursor()
    if model_id:
        cursor.execute("""
            SELECT id, model_id, date, status, reason, win_rate_old, win_rate_new, improvement_pct, warning, timestamp
            FROM promotion_logs WHERE model_id = ? ORDER BY timestamp DESC
        """, (model_id,))
    else:
        cursor.execute("""
            SELECT id, model_id, date, status, reason, win_rate_old, win_rate_new, improvement_pct, warning, timestamp
            FROM promotion_logs ORDER BY timestamp DESC
        """)
    rows = cursor.fetchall()
    conn.close()
    
    logs = []
    for row in rows:
        logs.append(PromotionLogRecord(
            id=row[0],
            model_id=row[1],
            date=row[2],
            status=row[3],
            reason=row[4] or "",
            win_rate_old=row[5] or 0.0,
            win_rate_new=row[6] or 0.0,
            improvement_pct=row[7] or 0.0,
            warning=bool(row[8]),
            timestamp=row[9]
        ))
    return logs

def enforce_model_retention(algorithm_prefix: str, max_retained: int = 3):
    models = get_all_models()
    matching_models = [m for m in models if m.id.startswith(algorithm_prefix) and m.status != "retired"]
    
    def get_win_rate(m: ModelMetadata) -> float:
        try:
            metrics = json.loads(m.metrics_json)
            return float(metrics.get("win_rate", 0.0))
        except Exception:
            return 0.0

    matching_models.sort(key=lambda m: (get_win_rate(m), m.last_trained), reverse=True)

    if len(matching_models) > max_retained:
        to_retire = matching_models[max_retained:]
        for m in to_retire:
            update_model_status(m.id, "retired")

def force_promote_model(model_id: str):
    import uuid
    import time
    from datetime import datetime
    
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        cursor = conn.cursor()
        
        # 1. Look up target model
        cursor.execute("SELECT id, status FROM models WHERE id = ?", (model_id,))
        row = cursor.fetchone()
        if not row:
            conn.close()
            raise ValueError(f"Model {model_id} not found.")
            
        target_status = row[1]
        if target_status.lower() == 'active':
            conn.close()
            raise ValueError(f"Model {model_id} is already active.")
            
        # 2. Extract prefix
        prefix = model_id.split('_v')[0] if '_v' in model_id else model_id.rsplit('_', 1)[0]
        
        # 3. Find currently active model(s) for that prefix
        cursor.execute("SELECT id FROM models WHERE id LIKE ? AND LOWER(status) = 'active'", (f"{prefix}%",))
        active_rows = cursor.fetchall()
        
        # 4. Retire currently active model(s) for the prefix
        for a_row in active_rows:
            a_id = a_row[0]
            if a_id != model_id:
                cursor.execute("UPDATE models SET status = 'retired' WHERE id = ?", (a_id,))
                
        # 5. Activate target model
        cursor.execute("UPDATE models SET status = 'active' WHERE id = ?", (model_id,))
        
        # 6. Log promotion decision
        log_id = str(uuid.uuid4())
        date_str = datetime.now().strftime("%Y-%m-%d")
        timestamp = int(time.time())
        
        cursor.execute("""
            INSERT INTO promotion_logs (id, model_id, date, status, reason, win_rate_old, win_rate_new, improvement_pct, warning, timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (log_id, model_id, date_str, "PROMOTED", "manual_rollback", 0.0, 0.0, 0.0, 0, timestamp))
        
        conn.commit()
        conn.close()

def save_job_status(job: JobStatusRecord):
    with FileLock(LOCK_PATH, timeout=30):
        with get_sqlite_conn(REGISTRY_DB_PATH) as conn:
            conn.execute("""
                INSERT OR REPLACE INTO job_status (id, type, status, progress, error, timestamp)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (job.id, job.type, job.status, job.progress, job.error, job.timestamp))
            conn.commit()

def get_job_status(job_id: str) -> Optional[JobStatusRecord]:
    with get_sqlite_conn(REGISTRY_DB_PATH) as conn:
        cursor = conn.cursor()
        cursor.execute("""
            SELECT id, type, status, progress, error, timestamp
            FROM job_status WHERE id = ?
        """, (job_id,))
        row = cursor.fetchone()
    if row:
        return JobStatusRecord(
            id=row[0],
            type=row[1],
            status=row[2],
            progress=row[3],
            error=row[4] or "",
            timestamp=row[5]
        )
    return None

def cleanup_old_logs(retention_seconds: int = 604800):
    cutoff = int(time.time()) - retention_seconds
    with FileLock(LOCK_PATH, timeout=30):
        with get_sqlite_conn(REGISTRY_DB_PATH) as conn:
            conn.execute("DELETE FROM job_status WHERE timestamp < ?", (cutoff,))
            conn.execute("DELETE FROM promotion_logs WHERE timestamp < ?", (cutoff,))
            conn.commit()
