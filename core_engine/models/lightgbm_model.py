import os
import time
import json
import joblib
import pandas as pd
import polars as pl
import lightgbm as lgb
from typing import Optional

from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.evaluation_engine.core import evaluate
from core_engine.models.registry import save_model_metadata, ModelMetadata

MODEL_DIR = os.path.join(os.path.dirname(__file__), '../../data/models')

def train_model():
    os.makedirs(MODEL_DIR, exist_ok=True)
    duck_conn = get_duckdb_conn()
    
    # Query features_m1 joined with labels_m1 and raw_ohlcv_m1
    query = """
        SELECT f.*, l.direction, r.close
        FROM features_m1 f
        JOIN labels_m1 l ON f.ts = l.ts
        JOIN raw_ohlcv_m1 r ON f.ts = r.ts
        ORDER BY f.ts ASC
    """
    df = duck_conn.execute(query).pl()
    
    if df.height == 0:
        raise ValueError("No data available for training.")
    
    # Drop rows with nulls
    df = df.drop_nulls()
    
    features = df.drop(["ts", "direction", "close"])
    
    direction_map = {"up": 1, "down": 0, "flat": 2}
    y_pl = df["direction"].map_elements(lambda x: direction_map.get(x, 2), return_dtype=pl.Int64)
    
    model = lgb.LGBMClassifier(random_state=42)
    X = features.to_pandas()
    y = y_pl.to_numpy()
    
    model.fit(X, y)
    
    preds = model.predict(X)
    
    rev_direction_map = {1: "up", 0: "down", 2: "flat"}
    preds_str = [rev_direction_map.get(p, "flat") for p in preds]
    preds_series = pl.Series("predictions", preds_str)
    
    # Call evaluate from evaluation_engine
    metrics = evaluate(preds_series, df["direction"], df["close"])
    
    artifact_path = os.path.join(MODEL_DIR, "lightgbm.pkl")
    joblib.dump(model, artifact_path)
    
    ts = int(time.time() * 1000)
    metadata = ModelMetadata(
        id="lightgbm_v1",
        status="active",
        last_trained=ts,
        best_params_json=json.dumps(model.get_params()),
        metrics_json=json.dumps(metrics),
        artifact_path=artifact_path
    )
    save_model_metadata(metadata)
    print(f"Model saved to {artifact_path}")


class LightGBMWrapper:
    def __init__(self, artifact_path: str):
        self.model = joblib.load(artifact_path)
        
    def predict(self, row: dict) -> tuple[str, float]:
        df = pd.DataFrame([row])
        pred = self.model.predict(df)[0]
        probs = self.model.predict_proba(df)[0]
        
        rev_direction_map = {1: "up", 0: "down", 2: "flat"}
        pred_str = rev_direction_map.get(pred, "flat")
        confidence = float(max(probs))
        
        return pred_str, confidence
