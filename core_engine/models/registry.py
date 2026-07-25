import os
import json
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

