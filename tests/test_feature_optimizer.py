import pytest
from unittest.mock import MagicMock, patch
import os
import json

from core_engine.feature_selector.optimizer import objective, run_feature_selection_study

def test_objective_returns_float():
    trial = MagicMock()
    trial.suggest_categorical.side_effect = lambda name, choices: choices[0]
    trial.suggest_int.side_effect = lambda name, low, high: low

    score = objective(trial)
    assert isinstance(score, float)
    assert 0.0 <= score <= 1.0

def test_run_feature_selection_study_saves_file(tmp_path):
    import optuna
    optuna_db_path = str(tmp_path / "optuna_studies.db")
    
    with patch("core_engine.feature_selector.optimizer.DATA_DIR", str(tmp_path), create=True), \
         patch("core_engine.feature_selector.optimizer.DB_URL", f"sqlite:///{optuna_db_path}", create=True):
        
        run_feature_selection_study(n_trials=2)
        
        # Verify db was created
        assert os.path.exists(optuna_db_path)
        
        # Verify study exists
        study = optuna.load_study(study_name="feature_selection", storage=f"sqlite:///{optuna_db_path}")
        assert len(study.trials) == 2
        
        feature_sets_dir = tmp_path / "feature_sets"
        assert feature_sets_dir.exists()
    
    files = list(feature_sets_dir.glob("selected_feature_set_v*.json"))
    assert len(files) == 1
    
    with open(files[0], 'r') as f:
        data = json.load(f)
        assert "version" in data
        assert "features" in data
