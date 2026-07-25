import pytest
from unittest.mock import MagicMock, patch
import pandas as pd
from core_engine.models.registry import ModelMetadata, PredictionRecord
from core_engine.predict.predict_service import run_predict


def test_run_predict_success():
    mock_df = pd.DataFrame([{
        "ts": 1700000000,
        "feature1": 1.0,
        "feature2": 2.0
    }])
    mock_duck = MagicMock()
    mock_duck.execute.return_value.df.return_value = mock_df

    model1 = ModelMetadata(
        id="lightgbm_1",
        status="active",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json="{}",
        artifact_path="/path/1"
    )
    model2 = ModelMetadata(
        id="xgboost_1",
        status="active",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json="{}",
        artifact_path="/path/2"
    )

    wrapper1 = MagicMock()
    wrapper1.predict.return_value = ("UP", 0.85)

    wrapper2 = MagicMock()
    wrapper2.predict.return_value = ("DOWN", 0.75)

    def mock_get_wrapper(model_id, artifact_path):
        if model_id == "lightgbm_1":
            return wrapper1
        elif model_id == "xgboost_1":
            return wrapper2
        raise ValueError(f"Unknown model_id {model_id}")

    with patch("core_engine.predict.predict_service.get_duckdb_conn", return_value=mock_duck), \
         patch("core_engine.predict.predict_service.get_active_models", return_value=[model1, model2]), \
         patch("core_engine.predict.predict_service.ModelFactory.get_wrapper", side_effect=mock_get_wrapper), \
         patch("core_engine.predict.predict_service.save_predictions") as mock_save, \
         patch("core_engine.aggregator.ensemble.compute_weights", return_value={}), \
         patch("core_engine.aggregator.ensemble.aggregate"):

        run_predict()

        assert mock_save.called
        args, _ = mock_save.call_args
        ts, results = args
        assert ts == 1700000000
        assert len(results) == 2
        assert results[0].model_id == "lightgbm_1"
        assert results[0].prediction == "UP"
        assert results[0].confidence == 0.85
        assert results[1].model_id == "xgboost_1"
        assert results[1].prediction == "DOWN"
        assert results[1].confidence == 0.75


def test_run_predict_fault_tolerance_one_model_fails():
    mock_df = pd.DataFrame([{
        "ts": 1700000000,
        "feature1": 1.0,
        "feature2": 2.0
    }])
    mock_duck = MagicMock()
    mock_duck.execute.return_value.df.return_value = mock_df

    model1 = ModelMetadata(
        id="lightgbm_1",
        status="active",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json="{}",
        artifact_path="/path/1"
    )
    model_faulty = ModelMetadata(
        id="xgboost_broken",
        status="active",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json="{}",
        artifact_path="/path/broken"
    )
    model2 = ModelMetadata(
        id="catboost_1",
        status="active",
        last_trained=1700000000,
        best_params_json="{}",
        metrics_json="{}",
        artifact_path="/path/2"
    )

    wrapper1 = MagicMock()
    wrapper1.predict.return_value = ("UP", 0.90)

    wrapper_faulty = MagicMock()
    wrapper_faulty.predict.side_effect = Exception("Model prediction crashed!")

    wrapper2 = MagicMock()
    wrapper2.predict.return_value = ("FLAT", 0.60)

    def mock_get_wrapper(model_id, artifact_path):
        if model_id == "lightgbm_1":
            return wrapper1
        elif model_id == "xgboost_broken":
            return wrapper_faulty
        elif model_id == "catboost_1":
            return wrapper2
        raise ValueError(f"Unknown model_id {model_id}")

    with patch("core_engine.predict.predict_service.get_duckdb_conn", return_value=mock_duck), \
         patch("core_engine.predict.predict_service.get_active_models", return_value=[model1, model_faulty, model2]), \
         patch("core_engine.predict.predict_service.ModelFactory.get_wrapper", side_effect=mock_get_wrapper), \
         patch("core_engine.predict.predict_service.save_predictions") as mock_save, \
         patch("core_engine.aggregator.ensemble.compute_weights", return_value={}), \
         patch("core_engine.aggregator.ensemble.aggregate"):

        # Should NOT raise exception, despite wrapper_faulty throwing Exception
        run_predict()

        assert mock_save.called
        ts, results = mock_save.call_args[0]
        assert ts == 1700000000
        assert len(results) == 2
        model_ids = [r.model_id for r in results]
        assert "lightgbm_1" in model_ids
        assert "catboost_1" in model_ids
        assert "xgboost_broken" not in model_ids


def test_run_predict_no_features():
    mock_df = pd.DataFrame()
    mock_duck = MagicMock()
    mock_duck.execute.return_value.df.return_value = mock_df

    with patch("core_engine.predict.predict_service.get_duckdb_conn", return_value=mock_duck), \
         patch("core_engine.predict.predict_service.get_active_models") as mock_get_models, \
         patch("core_engine.predict.predict_service.save_predictions") as mock_save:

        run_predict()
        mock_get_models.assert_not_called()
        mock_save.assert_not_called()


def test_run_predict_no_active_models():
    mock_df = pd.DataFrame([{
        "ts": 1700000000,
        "feature1": 1.0
    }])
    mock_duck = MagicMock()
    mock_duck.execute.return_value.df.return_value = mock_df

    with patch("core_engine.predict.predict_service.get_duckdb_conn", return_value=mock_duck), \
         patch("core_engine.predict.predict_service.get_active_models", return_value=[]), \
         patch("core_engine.predict.predict_service.save_predictions") as mock_save:

        run_predict()
        mock_save.assert_not_called()
