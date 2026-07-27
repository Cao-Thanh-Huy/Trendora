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

def _check_and_promote_feature_set(best_params_json: str, best_score: float):
    from core_engine.models.registry import get_active_feature_set, get_all_feature_sets, save_feature_set, FeatureSetDef, FeatureItemDef
    import time
    
    active_fs = get_active_feature_set()
    active_score = 0.0
    active_num_features = 999
    if active_fs and active_fs.eval_score:
        active_score = active_fs.eval_score.get("accuracy", 0.0)
        active_num_features = len(active_fs.features)
        
    params = json.loads(best_params_json)
    best_num_features = sum(1 for k, v in params.items() if v)
        
    # Ockham's Razor: Promote if strictly better, or equal score but fewer features
    if best_score > active_score or (abs(best_score - active_score) < 1e-6 and best_num_features < active_num_features):
        all_fs = get_all_feature_sets()
        new_version = max([fs.version for fs in all_fs]) + 1 if all_fs else 1
        new_id = f"v{new_version}"
        feature_list = []
        for feature_name, param_val in params.items():
            if not param_val:
                continue
            if feature_name in ["open", "high", "low", "close", "volume"]:
                feature_list.append(FeatureItemDef(name=feature_name, fn="base", params={"column": feature_name}))
            elif feature_name == "rsi":
                feature_list.append(FeatureItemDef(name=f"rsi_{param_val}", fn="rsi", params={"window": int(param_val)}))
            elif feature_name == "ema":
                feature_list.append(FeatureItemDef(name=f"ema_{param_val}", fn="ema", params={"fast": 10, "slow": int(param_val)}))
            elif feature_name == "macd":
                feature_list.append(FeatureItemDef(name="macd", fn="macd", params=param_val))
            elif feature_name == "bb":
                feature_list.append(FeatureItemDef(name="bb", fn="bb", params=param_val))
                
        new_fs = FeatureSetDef(
            id=new_id,
            version=new_version,
            created_at=int(time.time()),
            epsilon=0.01,
            features=feature_list,
            eval_score={"accuracy": best_score},
            is_active=True
        )
        save_feature_set(new_fs)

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
        
        cursor.execute("SELECT id, study_id, params FROM feature_selector_jobs WHERE state = 'pending' ORDER BY created_at ASC LIMIT 1")
        row = cursor.fetchone()
        
        if not row:
            conn.close()
            return
            
        job_id, study_id, params_json = row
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
                if not param_val:
                    continue
                used_features.add(feature_name)
                if feature_name in ["open", "high", "low", "close", "volume"]:
                    feature_list.append({"name": feature_name, "fn": "base", "params": {"column": feature_name}})
                elif feature_name == "rsi":
                    feature_list.append({"name": f"rsi_{param_val}", "fn": "rsi", "params": {"window": param_val}})
                elif feature_name == "ema":
                    feature_list.append({"name": f"ema_{param_val}", "fn": "ema", "params": {"fast": 10, "slow": param_val}})
                elif feature_name == "macd":
                    feature_list.append({"name": "macd", "fn": "macd", "params": param_val})
                elif feature_name == "bb":
                    feature_list.append({"name": "bb", "fn": "bb", "params": param_val})
            
        if not feature_list:
            score = 0.0
        else:
            score = evaluate_features_proxy(feature_list)
            
        with FileLock(PIPELINE_DB_LOCK, timeout=30):
            conn = get_sqlite_conn(PIPELINE_DB_PATH)
            now = datetime.utcnow().isoformat()
            
            # Update job state
            conn.execute("UPDATE feature_selector_jobs SET state = 'completed', score = ?, updated_at = ? WHERE id = ?", (score, now, job_id))
            
            # Update study state if study_id is present
            if study_id:
                conn.execute("UPDATE feature_selector_studies SET completed_trials = completed_trials + 1, updated_at = ? WHERE id = ?", (now, study_id))
            
            # Update feature_performance table
            cursor = conn.cursor()
            for feat in used_features:
                cursor.execute("SELECT avg_score, total_trials FROM feature_performance WHERE feature_name = ?", (feat,))
                row = cursor.fetchone()
                if row:
                    old_avg, total_trials = row
                    new_avg = ((old_avg * total_trials) + score) / (total_trials + 1)
                    cursor.execute("UPDATE feature_performance SET avg_score = ?, total_trials = ?, last_updated = ? WHERE feature_name = ?", (new_avg, total_trials + 1, now, feat))
                else:
                    cursor.execute("INSERT INTO feature_performance (feature_name, avg_score, total_trials, last_updated) VALUES (?, ?, ?, ?)", (feat, score, 1, now))
                    
            # Check if study is completed
            if study_id:
                cursor.execute("SELECT total_trials, completed_trials, failed_trials FROM feature_selector_studies WHERE id = ?", (study_id,))
                study_row = cursor.fetchone()
                if study_row:
                    total_t, comp_t, fail_t = study_row
                    if comp_t + fail_t >= total_t:
                        conn.execute("UPDATE feature_selector_studies SET status = 'completed', updated_at = ? WHERE id = ? AND status = 'running'", (now, study_id))
                        
                        cursor.execute("SELECT params, score FROM feature_selector_jobs WHERE study_id = ? AND state = 'completed' AND score IS NOT NULL", (study_id,))
                        trials = cursor.fetchall()
                        if trials:
                            best_trial = None
                            for row in trials:
                                p_json, p_score = row
                                try:
                                    p_dict = json.loads(p_json)
                                    p_num = sum(1 for k, v in p_dict.items() if v)
                                except:
                                    p_num = 999
                                
                                if not best_trial:
                                    best_trial = (p_json, p_score, p_num)
                                else:
                                    if p_score > best_trial[1]:
                                        best_trial = (p_json, p_score, p_num)
                                    elif abs(p_score - best_trial[1]) < 1e-6 and p_num < best_trial[2]:
                                        best_trial = (p_json, p_score, p_num)
                                        
                            if best_trial:
                                _check_and_promote_feature_set(best_trial[0], best_trial[1])
                            
            conn.commit()
            conn.close()
            
    except Exception as e:
        import traceback
        error_msg = traceback.format_exc()
        with FileLock(PIPELINE_DB_LOCK, timeout=30):
            conn = get_sqlite_conn(PIPELINE_DB_PATH)
            now = datetime.utcnow().isoformat()
            
            conn.execute("UPDATE feature_selector_jobs SET state = 'failed', error_msg = ?, updated_at = ? WHERE id = ?", (str(e), now, job_id))
            
            if study_id:
                conn.execute("UPDATE feature_selector_studies SET failed_trials = failed_trials + 1, updated_at = ? WHERE id = ?", (now, study_id))
                
                cursor = conn.cursor()
                cursor.execute("SELECT total_trials, completed_trials, failed_trials FROM feature_selector_studies WHERE id = ?", (study_id,))
                study_row = cursor.fetchone()
                if study_row:
                    total_t, comp_t, fail_t = study_row
                    if comp_t + fail_t >= total_t:
                        conn.execute("UPDATE feature_selector_studies SET status = 'completed', updated_at = ? WHERE id = ? AND status = 'running'", (now, study_id))
                        
                        cursor.execute("SELECT params, score FROM feature_selector_jobs WHERE study_id = ? AND state = 'completed' AND score IS NOT NULL", (study_id,))
                        trials = cursor.fetchall()
                        if trials:
                            best_trial = None
                            for row in trials:
                                p_json, p_score = row
                                try:
                                    p_dict = json.loads(p_json)
                                    p_num = sum(1 for k, v in p_dict.items() if v)
                                except:
                                    p_num = 999
                                
                                if not best_trial:
                                    best_trial = (p_json, p_score, p_num)
                                else:
                                    if p_score > best_trial[1]:
                                        best_trial = (p_json, p_score, p_num)
                                    elif abs(p_score - best_trial[1]) < 1e-6 and p_num < best_trial[2]:
                                        best_trial = (p_json, p_score, p_num)
                                        
                            if best_trial:
                                _check_and_promote_feature_set(best_trial[0], best_trial[1])
                            
            conn.commit()
            conn.close()
