import os
import json
import uuid
from datetime import datetime
import lightgbm as lgb
from sklearn.metrics import accuracy_score
import polars as pl
from filelock import FileLock

from core_engine.models.registry import FeatureSetDef, FeatureItemDef, save_feature_set
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.indicators.builder import parse_feature_json
from core_engine.storage.sqlite_conn import get_sqlite_conn

PIPELINE_DB_PATH = os.path.join(os.path.dirname(__file__), '../../data/pipeline_state.db')
PIPELINE_DB_LOCK = PIPELINE_DB_PATH + ".lock"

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

def process_feature_selector_jobs():
    with FileLock(PIPELINE_DB_LOCK, timeout=30):
        conn = get_sqlite_conn(PIPELINE_DB_PATH)
        cursor = conn.cursor()
        
        cursor.execute("SELECT id, params FROM feature_selector_jobs WHERE state = 'pending' ORDER BY created_at ASC LIMIT 1")
        row = cursor.fetchone()
        
        if not row:
            conn.close()
            return
            
        job_id, params_json = row
        cursor.execute("UPDATE feature_selector_jobs SET state = 'running', updated_at = ? WHERE id = ?", (datetime.utcnow().isoformat(), job_id))
        conn.commit()
        conn.close()

    try:
        params = json.loads(params_json)
        
        feature_list = []
        used_features = set()
        
        if "use_rsi" in params or "base_features" in params:
            # Old schema compatibility
            use_rsi = params.get("use_rsi", False)
            rsi_window = params.get("rsi_window")
            use_ema = params.get("use_ema", False)
            ema_window = params.get("ema_window")
            base_features = params.get("base_features", [])
            
            for bf in base_features:
                feature_list.append({"name": bf, "fn": "base", "params": {"column": bf}})
                used_features.add("base")
                
            if use_rsi and rsi_window:
                feature_list.append({"name": f"rsi_{rsi_window}", "fn": "rsi", "params": {"window": rsi_window}})
                used_features.add("rsi")
            if use_ema and ema_window:
                feature_list.append({"name": f"ema_{ema_window}", "fn": "ema", "params": {"fast": 10, "slow": ema_window}})
                used_features.add("ema")
        else:
            # New dynamic schema
            for feature_name, param_val in params.items():
                used_features.add(feature_name)
                if feature_name == "base":
                    # param_val is a list like ["close", "volume"]
                    for col in param_val:
                        feature_list.append({"name": col, "fn": "base", "params": {"column": col}})
                elif feature_name == "rsi":
                    feature_list.append({"name": f"rsi_{param_val}", "fn": "rsi", "params": {"window": param_val}})
                elif feature_name == "ema":
                    feature_list.append({"name": f"ema_{param_val}", "fn": "ema", "params": {"fast": 10, "slow": param_val}})
            
        if not feature_list:
            score = 0.0
        else:
            score = evaluate_features_proxy(feature_list)
            
        with FileLock(PIPELINE_DB_LOCK, timeout=30):
            conn = get_sqlite_conn(PIPELINE_DB_PATH)
            conn.execute("UPDATE feature_selector_jobs SET state = 'completed', score = ?, updated_at = ? WHERE id = ?", (score, datetime.utcnow().isoformat(), job_id))
            
            # Update feature_performance table
            cursor = conn.cursor()
            for feat in used_features:
                cursor.execute("SELECT avg_score, total_trials FROM feature_performance WHERE feature_name = ?", (feat,))
                row = cursor.fetchone()
                if row:
                    old_avg, total_trials = row
                    new_avg = ((old_avg * total_trials) + score) / (total_trials + 1)
                    cursor.execute("UPDATE feature_performance SET avg_score = ?, total_trials = ?, last_updated = ? WHERE feature_name = ?", (new_avg, total_trials + 1, datetime.utcnow().isoformat(), feat))
                else:
                    cursor.execute("INSERT INTO feature_performance (feature_name, avg_score, total_trials, last_updated) VALUES (?, ?, ?, ?)", (feat, score, 1, datetime.utcnow().isoformat()))
                    
            conn.commit()
            conn.close()
            
    except Exception as e:
        import traceback
        error_msg = traceback.format_exc()
        with FileLock(PIPELINE_DB_LOCK, timeout=30):
            conn = get_sqlite_conn(PIPELINE_DB_PATH)
            conn.execute("UPDATE feature_selector_jobs SET state = 'failed', error_msg = ?, updated_at = ? WHERE id = ?", (str(e), datetime.utcnow().isoformat(), job_id))
            conn.commit()
            conn.close()
