import os
import json
import yaml
from collections import defaultdict
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.storage.sqlite_conn import get_sqlite_conn
from core_engine.models.registry import get_active_models, save_final_signal, FinalSignalRecord
import polars as pl

CONFIG_PATH = os.path.join(os.path.dirname(__file__), '../../../config.yaml')

def load_config():
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH, 'r') as f:
            return yaml.safe_load(f)
    return {}

def compute_weights():
    config = load_config().get('aggregator', {})
    lookback_days = config.get('lookback_days', 7)
    
    active_models = get_active_models()
    if not active_models:
        return {}

    sqlite_conn = get_sqlite_conn(os.path.join(os.path.dirname(__file__), '../../data/registry.db'))
    duck_conn = get_duckdb_conn()
    
    weights = {}
    default_weight = 1.0 / len(active_models)
    
    try:
        max_ts_df = duck_conn.execute("SELECT MAX(ts) as max_ts FROM labels_m1").df()
        max_ts = max_ts_df['max_ts'].iloc[0]
        if max_ts is None:
            max_ts = 0
    except Exception:
        max_ts = 0
        
    cutoff_ts = max_ts - (lookback_days * 24 * 60 * 60 * 1000)
    
    for model in active_models:
        cursor = sqlite_conn.cursor()
        cursor.execute("""
            SELECT timestamp, prediction 
            FROM predictions_raw 
            WHERE model_id = ? AND timestamp >= ?
        """, (model.id, cutoff_ts))
        preds = cursor.fetchall()
        
        if not preds:
            weights[model.id] = default_weight
            continue
            
        correct = 0
        total = 0
        for ts, pred in preds:
            try:
                actual_df = duck_conn.execute(f"SELECT direction FROM labels_m1 WHERE ts = {ts}").df()
                if not actual_df.empty:
                    actual = actual_df['direction'].iloc[0]
                    if pred == actual:
                        correct += 1
                    total += 1
            except Exception:
                pass
                
        if total > 0:
            weights[model.id] = correct / total
        else:
            weights[model.id] = default_weight
            
    sqlite_conn.close()
    
    total_weight = sum(weights.values())
    if total_weight > 0:
        for k in weights:
            weights[k] /= total_weight
            
    return weights

def aggregate(timestamp: int, predictions_raw: list, weights: dict):
    if not predictions_raw:
        return
        
    vote_scores = defaultdict(float)
    contributing_models = {}
    weights_used = {}
    
    total_active_weight = 0.0
    active_weights = {}
    
    for p in predictions_raw:
        m_id = p.model_id
        if m_id in weights:
            active_weights[m_id] = weights[m_id]
            total_active_weight += weights[m_id]
            
    if total_active_weight == 0:
        for p in predictions_raw:
            active_weights[p.model_id] = 1.0 / len(predictions_raw)
        total_active_weight = 1.0
        
    for p in predictions_raw:
        m_id = p.model_id
        pred = p.prediction
        norm_weight = active_weights.get(m_id, 0.0) / total_active_weight
        
        vote_scores[pred] += norm_weight * p.confidence
        contributing_models[m_id] = pred
        weights_used[m_id] = norm_weight
        
    final_direction = max(vote_scores.items(), key=lambda x: x[1])[0]
    final_confidence = vote_scores[final_direction]
    
    record = FinalSignalRecord(
        timestamp=timestamp,
        direction=final_direction,
        confidence=final_confidence,
        contributing_models_json=json.dumps(contributing_models),
        weights_used_json=json.dumps(weights_used)
    )
    save_final_signal(record)
