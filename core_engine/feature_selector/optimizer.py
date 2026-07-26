import os
import json
import optuna
from datetime import datetime
import lightgbm as lgb
from sklearn.metrics import accuracy_score
import polars as pl

from core_engine.models.registry import FeatureSetDef, FeatureItemDef, save_feature_set
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.indicators.builder import parse_feature_json

DB_URL = "sqlite:///data/optuna_studies.db"

def evaluate_features_proxy(features_list):
    conn = get_duckdb_conn()
    df_raw = conn.execute("SELECT * FROM raw_ohlcv_m1 ORDER BY ts ASC").pl()
    if len(df_raw) < 100:
        return 0.0
    
    exprs = parse_feature_json(features_list)
    df_features = df_raw.with_columns(exprs).drop_nulls()
    
    df_labels = conn.execute("SELECT * FROM labels_m1 ORDER BY ts ASC").pl()
    df_joined = df_features.join(df_labels, on="ts", how="inner").drop_nulls()
    
    if len(df_joined) < 100:
        return 0.0
        
    feature_names = [f["name"] for f in features_list]
    X = df_joined.select(feature_names).to_pandas()
    y = df_joined.select(pl.col("direction").replace({"up": 1, "down": 0})).to_pandas()["direction"]
    
    n_splits = 3
    fold_size = len(X) // (n_splits + 1)
    
    if fold_size < 10:
        return 0.0
        
    scores = []
    
    for i in range(n_splits):
        train_start = 0
        train_end = fold_size * (i + 1)
        test_start = train_end
        test_end = fold_size * (i + 2)
        
        X_train = X.iloc[train_start:train_end]
        y_train = y.iloc[train_start:train_end]
        X_test = X.iloc[test_start:test_end]
        y_test = y.iloc[test_start:test_end]
        
        if len(X_train) == 0 or len(X_test) == 0:
            continue
            
        model = lgb.LGBMClassifier(n_estimators=50, random_state=42)
        model.fit(X_train, y_train)
        preds = model.predict(X_test)
        
        acc = accuracy_score(y_test, preds)
        scores.append(acc)
        
    return sum(scores) / len(scores) if scores else 0.0

def objective(trial):
    try:
        use_rsi = trial.suggest_categorical("use_rsi", [True, False])
        rsi_window = trial.suggest_int("rsi_window", 7, 21) if use_rsi else None
            
        use_ema = trial.suggest_categorical("use_ema", [True, False])
        ema_window = trial.suggest_int("ema_window", 10, 100) if use_ema else None
        
        feature_list = []
        if use_rsi:
            feature_list.append({"name": f"rsi_{rsi_window}", "fn": "rsi", "params": {"window": rsi_window}})
        if use_ema:
            feature_list.append({"name": f"ema_{ema_window}", "fn": "ema", "params": {"fast": 10, "slow": ema_window}})
            
        if not feature_list:
            return 0.0
            
        return evaluate_features_proxy(feature_list)
    except Exception as e:
        import sys, traceback
        print(f"Trial failed: {e}", file=sys.stderr)
        traceback.print_exc(file=sys.stderr)
        raise optuna.exceptions.TrialPruned(f"Failed: {str(e)}")

def run_feature_selection_study(n_trials=3):
    study = optuna.create_study(
        direction="maximize",
        storage=DB_URL,
        study_name="feature_selection",
        load_if_exists=True
    )
    study.optimize(objective, n_trials=n_trials)
    
    best_params = study.best_params
    feature_list = []
    if best_params.get("use_rsi"):
        feature_list.append(FeatureItemDef(name=f"rsi_{best_params['rsi_window']}", fn="rsi", params={"window": best_params['rsi_window']}))
    if best_params.get("use_ema"):
        feature_list.append(FeatureItemDef(name=f"ema_{best_params['ema_window']}", fn="ema", params={"fast": 10, "slow": best_params['ema_window']}))
        
    version = int(datetime.now().timestamp())
    version_id = f"v{version}"
    
    fs_def = FeatureSetDef(
        id=version_id,
        version=version,
        created_at=version,
        epsilon=0.001,
        features=feature_list,
        eval_score={"proxy_accuracy": study.best_value},
        is_active=True
    )
    
    save_feature_set(fs_def)
    return version_id
