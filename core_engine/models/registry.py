import os
import json
from pydantic import BaseModel, ConfigDict
from filelock import FileLock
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
