import os
import time
import json
import joblib
import pandas as pd
import polars as pl
import optuna
import numpy as np
from typing import Optional

from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.evaluation_engine.core import evaluate
from core_engine.models.registry import save_model_metadata, ModelMetadata

from sklearn.linear_model import RidgeClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import RobustScaler

MODEL_DIR = os.path.join(os.path.dirname(__file__), '../../data/models')
DB_URL = "sqlite:///data/optuna_ridge.db"

def prepare_data():
    duck_conn = get_duckdb_conn()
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
    df = df.drop_nulls()
    features = df.drop(["ts", "direction", "close"])
    direction_map = {"up": 1, "down": 0, "flat": 2}
    y_pl = df["direction"].map_elements(lambda x: direction_map.get(x, 2), return_dtype=pl.Int64)
    return df, features.to_pandas(), y_pl.to_numpy()

def objective(trial, scale_pos_weight=None, class_weight=None):
    df, X, y = prepare_data()
    
    alpha = trial.suggest_float('alpha', 0.1, 10.0, log=True)
    model = Pipeline([('scaler', RobustScaler()), ('classifier', RidgeClassifier(alpha=alpha, random_state=42, class_weight=class_weight))])
    
    # Simple train-test split for evaluation
    split_idx = int(len(X) * 0.8)
    X_train, X_test = X.iloc[:split_idx], X.iloc[split_idx:]
    y_train, y_test = y[:split_idx], y[split_idx:]
    
    model.fit(X_train, y_train)
    preds = model.predict(X_test)
    
    rev_direction_map = {1: "up", 0: "down", 2: "flat"}
    preds_str = [rev_direction_map.get(int(np.ravel(p)[0]), "flat") for p in preds]
    preds_series = pl.Series("predictions", preds_str)
    
    # We evaluate and return combined score
    metrics = evaluate(preds_series, df["direction"][split_idx:], df["close"][split_idx:])
    
    # Extract combined score from overall
    combined_score = metrics["overall"]["combined_score"]
    return combined_score

def train_model(scale_pos_weight=None, class_weight=None):
    os.makedirs(MODEL_DIR, exist_ok=True)
    
    # We need to construct absolute path for optuna to work correctly on windows
    abs_db_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../data/optuna_ridge.db'))
    storage_url = f"sqlite:///{abs_db_path}"
    
    study = optuna.create_study(
        direction="maximize",
        storage=storage_url,
        study_name="ridge_study",
        load_if_exists=True
    )
    study.optimize(lambda trial: objective(trial, scale_pos_weight, class_weight), n_trials=10)
    
    best_params = study.best_params
    
    df, X, y = prepare_data()
    
    model = Pipeline([('scaler', RobustScaler()), ('classifier', RidgeClassifier(alpha=best_params['alpha'], random_state=42, class_weight=class_weight))])
    
    model.fit(X, y)
    preds = model.predict(X)
    
    rev_direction_map = {1: "up", 0: "down", 2: "flat"}
    preds_str = [rev_direction_map.get(int(np.ravel(p)[0]), "flat") for p in preds]
    preds_series = pl.Series("predictions", preds_str)
    
    metrics = evaluate(preds_series, df["direction"], df["close"])
    
    artifact_path = os.path.join(MODEL_DIR, "ridge.pkl")
    joblib.dump(model, artifact_path)
    
    ts = int(time.time() * 1000)
    metadata = ModelMetadata(
        id="ridge_v1",
        status="active",
        last_trained=ts,
        best_params_json=json.dumps(best_params),
        metrics_json=json.dumps(metrics),
        artifact_path=artifact_path
    )
    save_model_metadata(metadata)
    print(f"Model saved to {artifact_path}")

class RidgeWrapper:
    def __init__(self, artifact_path: str):
        self.model = joblib.load(artifact_path)
        
    def predict(self, row: dict) -> tuple[str, float]:
        df = pd.DataFrame([row])
        pred_raw = self.model.predict(df)
        pred = int(np.ravel(pred_raw)[0])
        # RidgeClassifier does not have predict_proba
        dists = self.model.decision_function(df)[0]
        probs = np.exp(dists) / np.sum(np.exp(dists))
        confidence = float(max(probs))
        
        rev_direction_map = {1: "UP", 0: "DOWN", 2: "FLAT"}
        pred_str = rev_direction_map.get(pred, "FLAT")
        
        return pred_str, confidence
