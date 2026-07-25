import os
import json
import random
from datetime import datetime
import optuna

DATA_DIR = "data"
DB_URL = "sqlite:///data/optuna_studies.db"

def objective(trial):
    # Suggest flags
    use_rsi = trial.suggest_categorical("use_rsi", [True, False])
    if use_rsi:
        trial.suggest_int("rsi_window", 7, 21)
        
    use_ema = trial.suggest_categorical("use_ema", [True, False])
    if use_ema:
        trial.suggest_int("ema_window", 10, 100)
    
    # Mock proxy score between 0 and 1
    score = random.random()
    return score

def run_feature_selection_study(n_trials=10):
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
        feature_list.append({"name": "rsi", "fn": "rsi", "params": {"window": best_params.get("rsi_window")}})
    if best_params.get("use_ema"):
        feature_list.append({"name": "ema", "fn": "ema", "params": {"fast": 10, "slow": best_params.get("ema_window")}})
        
    version = int(datetime.now().timestamp())
    feature_set = {
        "version": version,
        "features": feature_list
    }
    
    feature_sets_dir = os.path.join(DATA_DIR, "feature_sets")
    os.makedirs(feature_sets_dir, exist_ok=True)
    
    output_path = os.path.join(feature_sets_dir, f"selected_feature_set_v{version}.json")
    with open(output_path, 'w') as f:
        json.dump(feature_set, f, indent=4)
        
    return feature_set
