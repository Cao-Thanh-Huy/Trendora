import os
import json
import time
import traceback
import importlib
import logging

logger = logging.getLogger(__name__)

from core_engine.models.registry import insert_training_placeholder
from core_engine.models.factory import ModelFactory
from .model_lightgbm import train_model as train_lightgbm
from .model_xgboost import train_model as train_xgboost
from .model_catboost import train_model as train_catboost
from .model_randomforest import train_model as train_randomforest
from .model_extratrees import train_model as train_extratrees
from .model_logreg import train_model as train_logreg
from .model_ridge import train_model as train_ridge
from .model_svm import train_model as train_svm
from .model_knn import train_model as train_knn
from .model_sarimax import train_model as train_sarimax

TRAIN_STATUS_PATH = os.path.join(os.path.dirname(__file__), '../../data/train_status.json')

def update_status(status_dict):
    os.makedirs(os.path.dirname(TRAIN_STATUS_PATH), exist_ok=True)
    with open(TRAIN_STATUS_PATH, 'w', encoding='utf-8') as f:
        json.dump(status_dict, f, indent=4)

def calculate_class_weights():
    from core_engine.storage.duckdb_conn import get_duckdb_conn
    try:
        duck_conn = get_duckdb_conn()
        total_rows = duck_conn.execute("SELECT count(*) FROM features_m1").fetchone()[0]
        limit_val = int(total_rows * 0.8)
        query = f"""
            WITH top_rows AS (
                SELECT l.direction
                FROM features_m1 f
                JOIN labels_m1 l ON f.ts = l.ts
                JOIN raw_ohlcv_m1 r ON f.ts = r.ts
                ORDER BY f.ts ASC
                LIMIT {limit_val}
            )
            SELECT direction, count(*) as c FROM top_rows GROUP BY direction
        """
        counts = {row[0]: row[1] for row in duck_conn.execute(query).fetchall()}
        
        count_0 = counts.get('down', 1)
        count_1 = counts.get('up', 1)
        count_2 = counts.get('flat', 1)
        
        scale_pos_weight = count_0 / max(1, count_1)
        
        total = count_0 + count_1 + count_2
        class_weight = {
            0: total / (3.0 * max(1, count_0)),
            1: total / (3.0 * max(1, count_1)),
            2: total / (3.0 * max(1, count_2))
        }
        
        return scale_pos_weight, class_weight
    except Exception as e:
        logger.error(f"Failed to calculate class weights: {e}")
        return 1.0, None

def train_all_models():
    models = [
        ("lightgbm", train_lightgbm),
        ("xgboost", train_xgboost),
        ("catboost", train_catboost),
        ("randomforest", train_randomforest),
        ("extratrees", train_extratrees),
        ("logreg", train_logreg),
        ("ridge", train_ridge),
        ("svm", train_svm),
        ("knn", train_knn),
        ("sarimax", train_sarimax)
    ]
    
    status = {
        "status": "running",
        "progress": "0/10",
        "current_model": "",
        "errors": [],
        "completed": [],
        "last_updated": int(time.time())
    }
    update_status(status)
    
    scale_pos_weight, class_weight = calculate_class_weights()
    
    for i, (name, train_fn) in enumerate(models):
        status["current_model"] = name
        status["progress"] = f"{i}/10"
        status["last_updated"] = int(time.time())
        update_status(status)
        
        try:
            train_fn(scale_pos_weight=scale_pos_weight, class_weight=class_weight)
            status["completed"].append(name)
        except Exception as e:
            err_msg = str(e)
            status["errors"].append({name: err_msg})
            print(f"Error training {name}: {err_msg}")
            traceback.print_exc()
            
    status["status"] = "finished"
    status["progress"] = "10/10"
    status["current_model"] = ""
    status["last_updated"] = int(time.time())
    update_status(status)
    
    print("All models training sequence completed.")


def run_train_all_job():
    models = list(ModelFactory._registry.keys())
    total = len(models)
    
    status = {
        "status": "running",
        "progress": f"0/{total}",
        "current_model": "",
        "errors": [],
        "completed": [],
        "last_updated": int(time.time())
    }
    update_status(status)
    
    scale_pos_weight, class_weight = calculate_class_weights()
    
    for i, prefix in enumerate(models):
        status["current_model"] = prefix
        status["progress"] = f"{i}/{total}"
        status["last_updated"] = int(time.time())
        update_status(status)
        
        model_id = f"{prefix}_v1"
        try:
            insert_training_placeholder(model_id)
            module_name, _ = ModelFactory._registry[prefix]
            module = importlib.import_module(module_name)
            if hasattr(module, 'train_model'):
                print(f"Training {model_id}...")
                module.train_model(scale_pos_weight=scale_pos_weight, class_weight=class_weight) # This saves as ACTIVE
                status["completed"].append(prefix)
            else:
                print(f"Skipping {model_id}, no train_model found.")
        except Exception as e:
            err_msg = str(e)
            status["errors"].append({prefix: err_msg})
            print(f"Failed to train {model_id}: {err_msg}")
            
            # Set to FAILED in registry
            from core_engine.storage.sqlite_conn import get_sqlite_conn
            import os
            sqlite_path = os.path.join(os.path.dirname(__file__), '../../data/registry.db')
            try:
                conn = get_sqlite_conn(sqlite_path)
                cursor = conn.cursor()
                cursor.execute("UPDATE models SET status = 'FAILED' WHERE id = ?", (model_id,))
                conn.commit()
                conn.close()
            except Exception as inner_e:
                print(f"Failed to update status to FAILED for {model_id}: {inner_e}")
            
    status["status"] = "finished"
    status["progress"] = f"{total}/{total}"
    status["current_model"] = ""
    status["last_updated"] = int(time.time())
    update_status(status)

