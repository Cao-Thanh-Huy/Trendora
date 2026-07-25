import os
import json
import time
import traceback
import importlib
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
    
    for i, (name, train_fn) in enumerate(models):
        status["current_model"] = name
        status["progress"] = f"{i}/10"
        status["last_updated"] = int(time.time())
        update_status(status)
        
        try:
            train_fn()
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
    for prefix in models:
        model_id = f"{prefix}_v1"
        try:
            insert_training_placeholder(model_id)
            module_name, _ = ModelFactory._registry[prefix]
            module = importlib.import_module(module_name)
            if hasattr(module, 'train_model'):
                print(f"Training {model_id}...")
                module.train_model() # This saves as ACTIVE
            else:
                print(f"Skipping {model_id}, no train_model found.")
        except Exception as e:
            print(f"Failed to train {model_id}: {e}")

