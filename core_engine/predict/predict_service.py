import time
import logging
from core_engine.storage.duckdb_conn import get_duckdb_conn
from core_engine.models.registry import get_active_models, save_predictions, PredictionRecord
from core_engine.models.factory import ModelFactory

logger = logging.getLogger(__name__)

def run_predict():
    duck_conn = get_duckdb_conn()
    # Get latest row from features_m1
    query = "SELECT * FROM features_m1 ORDER BY ts DESC LIMIT 1"
    df = duck_conn.execute(query).df()
    
    if df.empty:
        logger.info("No features available for prediction.")
        print("No features available for prediction.")
        return
        
    latest_row = df.iloc[0].to_dict()
    ts = int(latest_row.pop("ts"))
    
    active_models = get_active_models()
    if not active_models:
        logger.info("No active models available.")
        print("No active models available.")
        return
        
    results = []
    for model_meta in active_models:
        try:
            wrapper = ModelFactory.get_wrapper(model_meta.id, model_meta.artifact_path)
            pred_str, conf = wrapper.predict(latest_row)
            
            results.append(PredictionRecord(
                timestamp=ts,
                model_id=model_meta.id,
                prediction=pred_str,
                confidence=conf
            ))
        except Exception as e:
            logger.error(f"Prediction failed for model {model_meta.id}: {e}")
            print(f"Prediction failed for model {model_meta.id}: {e}")
            
    if results:
        save_predictions(ts, results)
        logger.info(f"Saved {len(results)} predictions for timestamp {ts}")
        print(f"Saved {len(results)} predictions for timestamp {ts}")
        try:
            from core_engine.aggregator.ensemble import compute_weights, aggregate
            weights = compute_weights()
            aggregate(ts, results, weights)
        except Exception as e:
            logger.error(f"Aggregation failed: {e}")
            print(f"Aggregation failed: {e}")

