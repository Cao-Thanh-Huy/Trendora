import os
import time
import json
import joblib
import pandas as pd
import numpy as np
import polars as pl
import optuna
from statsmodels.tsa.statespace.sarimax import SARIMAX
import warnings

from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.evaluation_engine.core import evaluate
from core_engine.models.registry import save_model_metadata, ModelMetadata

MODEL_DIR = os.path.join(os.path.dirname(__file__), '../../data/models')
DB_URL = "sqlite:///data/optuna_sarimax.db"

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
    
    # Calculate returns for SARIMAX target
    prices = df["close"].to_numpy()
    returns = np.zeros_like(prices)
    if len(prices) > 1:
        returns[1:] = (prices[1:] - prices[:-1]) / prices[:-1]
    
    features = df.drop(["ts", "direction", "close"])
    return df, features.to_pandas(), returns

def map_predictions(preds_num, threshold):
    res = []
    for p in preds_num:
        if p > threshold:
            res.append("up")
        elif p < -threshold:
            res.append("down")
        else:
            res.append("flat")
    return res

def objective(trial, scale_pos_weight=None, class_weight=None):
    df, X, y = prepare_data()
    
    p = trial.suggest_int('p', 0, 3)
    d = trial.suggest_int('d', 0, 1)
    q = trial.suggest_int('q', 0, 3)
    threshold = trial.suggest_float('threshold', -0.05, 0.05)
    
    split_idx = int(len(X) * 0.8)
    X_train, X_test = X.iloc[:split_idx], X.iloc[split_idx:]
    y_train, y_test = y[:split_idx], y[split_idx:]
    
    # Fast approach: we fit SARIMAX on train, predict on test
    # statsmodels SARIMAX can be slow, so we suppress warnings
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        try:
            model = SARIMAX(endog=y_train, exog=X_train, order=(p, d, q))
            results = model.fit(disp=False)
            preds_num = results.predict(start=len(y_train), end=len(y_train)+len(y_test)-1, exog=X_test)
        except Exception:
            return -999.0
    
    preds_str = map_predictions(preds_num, threshold)
    preds_series = pl.Series("predictions", preds_str)
    
    metrics = evaluate(preds_series, df["direction"][split_idx:], df["close"][split_idx:])
    
    return metrics["overall"]["combined_score"]

def train_model(scale_pos_weight=None, class_weight=None):
    os.makedirs(MODEL_DIR, exist_ok=True)
    
    abs_db_path = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../data/optuna_sarimax.db'))
    storage_url = f"sqlite:///{abs_db_path}"
    
    study = optuna.create_study(
        direction="maximize",
        storage=storage_url,
        study_name="sarimax_study",
        load_if_exists=True
    )
    study.optimize(objective, n_trials=5)  # fewer trials as SARIMAX is slow
    
    best_params = study.best_params
    p, d, q, threshold = best_params['p'], best_params['d'], best_params['q'], best_params['threshold']
    
    df, X, y = prepare_data()
    
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        model = SARIMAX(endog=y, exog=X, order=(p, d, q))
        results = model.fit(disp=False)
        # in-sample prediction just to get metrics, real usage predicts out of sample
        preds_num = results.predict(start=0, end=len(y)-1, exog=X)
    
    preds_str = map_predictions(preds_num, threshold)
    preds_series = pl.Series("predictions", preds_str)
    
    metrics = evaluate(preds_series, df["direction"], df["close"])
    
    artifact_path = os.path.join(MODEL_DIR, "sarimax.pkl")
    # For statsmodels, it's safer to save the results wrapper or the params
    # joblib.dump might work, but results wrapper has save()
    joblib.dump({"model": results, "threshold": threshold, "p": p, "d": d, "q": q}, artifact_path)
    
    ts = int(time.time() * 1000)
    metadata = ModelMetadata(
        id="sarimax_v1",
        status="active",
        last_trained=ts,
        best_params_json=json.dumps(best_params),
        metrics_json=json.dumps(metrics),
        artifact_path=artifact_path
    )
    save_model_metadata(metadata)
    print(f"Model saved to {artifact_path}")

class SARIMAXWrapper:
    def __init__(self, artifact_path: str):
        data = joblib.load(artifact_path)
        self.results = data["model"]
        self.threshold = data["threshold"]
        
    def predict(self, row: dict) -> tuple[str, float]:
        df = pd.DataFrame([row])
        # SARIMAX needs historical endog if predicting future, but statsmodels allows predicting with new exog by extending or simply taking the next step.
        # This is a simplification for real-time. We use forecast(1, exog=df)
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            # predict 1 step ahead
            pred_num = self.results.forecast(steps=1, exog=df)[0]
        
        pred_str = map_predictions([pred_num], self.threshold)[0].upper()
        confidence = 0.5  # SARIMAX doesn't give a direct class probability
        
        return pred_str, confidence
