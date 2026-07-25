import pytest
from unittest.mock import patch, MagicMock
from core_engine.models.trainer import run_train_all_job

def test_run_train_all_job_success():
    fake_registry = {
        "modela": ("core_engine.models.model_a", "ModelAWrapper"),
        "modelb": ("core_engine.models.model_b", "ModelBWrapper"),
    }
    
    mock_module_a = MagicMock()
    mock_module_b = MagicMock()

    def fake_import(name):
        if name == "core_engine.models.model_a":
            return mock_module_a
        elif name == "core_engine.models.model_b":
            return mock_module_b
        raise ImportError(f"Unknown module {name}")

    with patch("core_engine.models.factory.ModelFactory._registry", fake_registry), \
         patch("core_engine.models.trainer.insert_training_placeholder") as mock_placeholder, \
         patch("importlib.import_module", side_effect=fake_import):

        run_train_all_job()

        assert mock_placeholder.call_count == 2
        mock_placeholder.assert_any_call("modela_v1")
        mock_placeholder.assert_any_call("modelb_v1")
        
        mock_module_a.train_model.assert_called_once()
        mock_module_b.train_model.assert_called_once()

def test_run_train_all_job_missing_train_model():
    fake_registry = {
        "modela": ("core_engine.models.model_a", "ModelAWrapper"),
    }
    
    mock_module_a = MagicMock(spec=[])  # no train_model attribute

    with patch("core_engine.models.factory.ModelFactory._registry", fake_registry), \
         patch("core_engine.models.trainer.insert_training_placeholder") as mock_placeholder, \
         patch("importlib.import_module", return_value=mock_module_a):

        run_train_all_job()

        mock_placeholder.assert_called_once_with("modela_v1")

def test_run_train_all_job_handles_exception():
    fake_registry = {
        "modela": ("core_engine.models.model_a", "ModelAWrapper"),
        "modelb": ("core_engine.models.model_b", "ModelBWrapper"),
    }
    
    mock_module_a = MagicMock()
    mock_module_a.train_model.side_effect = RuntimeError("Optuna failed")
    mock_module_b = MagicMock()

    def fake_import(name):
        if name == "core_engine.models.model_a":
            return mock_module_a
        elif name == "core_engine.models.model_b":
            return mock_module_b
        raise ImportError(f"Unknown module {name}")

    with patch("core_engine.models.factory.ModelFactory._registry", fake_registry), \
         patch("core_engine.models.trainer.insert_training_placeholder") as mock_placeholder, \
         patch("importlib.import_module", side_effect=fake_import):

        run_train_all_job()

        assert mock_placeholder.call_count == 2
        mock_module_a.train_model.assert_called_once()
        mock_module_b.train_model.assert_called_once()
