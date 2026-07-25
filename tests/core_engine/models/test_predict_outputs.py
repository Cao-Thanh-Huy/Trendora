import pytest
from unittest.mock import MagicMock, patch
import numpy as np
from core_engine.models.model_catboost import CatBoostWrapper
from core_engine.models.model_extratrees import ExtraTreesWrapper
from core_engine.models.model_knn import KNNWrapper
from core_engine.models.model_lightgbm import LightGBMWrapper
from core_engine.models.model_logreg import LogRegWrapper
from core_engine.models.model_randomforest import RandomForestWrapper
from core_engine.models.model_ridge import RidgeWrapper
from core_engine.models.model_sarimax import SARIMAXWrapper
from core_engine.models.model_svm import SVMWrapper
from core_engine.models.model_xgboost import XGBoostWrapper


SKLEARN_LIKE_WRAPPERS = [
    (CatBoostWrapper, "catboost"),
    (ExtraTreesWrapper, "extratrees"),
    (KNNWrapper, "knn"),
    (LightGBMWrapper, "lightgbm"),
    (LogRegWrapper, "logreg"),
    (RandomForestWrapper, "randomforest"),
    (SVMWrapper, "svm"),
    (XGBoostWrapper, "xgboost"),
]


@pytest.mark.parametrize("wrapper_cls, name", SKLEARN_LIKE_WRAPPERS)
@pytest.mark.parametrize("pred_class, expected_dir", [
    (1, "UP"),
    (0, "DOWN"),
    (2, "FLAT"),
])
@pytest.mark.parametrize("format_fn", [
    lambda c: np.array([[c]]),  # 2D numpy array (CatBoost shape)
    lambda c: np.array([c]),   # 1D numpy array (sklearn/lgbm/xgb shape)
    lambda c: [c],             # list format
])
def test_sklearn_like_wrappers_predict_uppercase(wrapper_cls, name, pred_class, expected_dir, format_fn):
    mock_model = MagicMock()
    mock_model.predict.return_value = format_fn(pred_class)
    mock_model.predict_proba.return_value = [[0.2, 0.7, 0.1]]

    with patch("joblib.load", return_value=mock_model):
        wrapper = wrapper_cls("dummy_path.pkl")
        direction, confidence = wrapper.predict({"feat1": 1.0})
        assert direction == expected_dir
        assert direction in ["UP", "DOWN", "FLAT"]


@pytest.mark.parametrize("pred_class, expected_dir", [
    (1, "UP"),
    (0, "DOWN"),
    (2, "FLAT"),
])
@pytest.mark.parametrize("format_fn", [
    lambda c: np.array([[c]]),  # 2D numpy array
    lambda c: np.array([c]),   # 1D numpy array
    lambda c: [c],             # list format
])
def test_ridge_wrapper_predict_uppercase(pred_class, expected_dir, format_fn):
    mock_model = MagicMock()
    mock_model.predict.return_value = format_fn(pred_class)
    mock_model.decision_function.return_value = np.array([[0.1, 0.8, 0.1]])

    with patch("joblib.load", return_value=mock_model):
        wrapper = RidgeWrapper("dummy_path.pkl")
        direction, confidence = wrapper.predict({"feat1": 1.0})
        assert direction == expected_dir
        assert direction in ["UP", "DOWN", "FLAT"]


@pytest.mark.parametrize("pred_num, threshold, expected_dir", [
    (0.05, 0.01, "UP"),
    (-0.05, 0.01, "DOWN"),
    (0.005, 0.01, "FLAT"),
])
def test_sarimax_wrapper_predict_uppercase(pred_num, threshold, expected_dir):
    mock_results = MagicMock()
    mock_results.forecast.return_value = [pred_num]

    with patch("joblib.load", return_value={"model": mock_results, "threshold": threshold}):
        wrapper = SARIMAXWrapper("dummy_path.pkl")
        direction, confidence = wrapper.predict({"feat1": 1.0})
        assert direction == expected_dir
        assert direction in ["UP", "DOWN", "FLAT"]
