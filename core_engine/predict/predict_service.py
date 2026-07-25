import time
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.models.registry import get_active_models, save_predictions, PredictionRecord
from core_engine.models.lightgbm_model import LightGBMWrapper

def run_predict():
    duck_conn = get_duckdb_conn()
    # Get latest row from features_m1
    query = "SELECT * FROM features_m1 ORDER BY ts DESC LIMIT 1"
    df = duck_conn.execute(query).df()
    
    if df.empty:
        print("No features available for prediction.")
        return
        
    latest_row = df.iloc[0].to_dict()
    ts = int(latest_row.pop("ts"))
    
    active_models = get_active_models()
    if not active_models:
        print("No active models available.")
        return
        
    results = []
    for model_meta in active_models:
        if model_meta.id.startswith("lightgbm"):
            wrapper = LightGBMWrapper(model_meta.artifact_path)
            pred_str, conf = wrapper.predict(latest_row)
            
            results.append(PredictionRecord(
                timestamp=ts,
                model_id=model_meta.id,
                prediction=pred_str,
                confidence=conf
            ))
            
    if results:
        save_predictions(ts, results)
        print(f"Saved {len(results)} predictions for timestamp {ts}")
