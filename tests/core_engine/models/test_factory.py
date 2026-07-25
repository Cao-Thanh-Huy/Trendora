import pytest
from unittest.mock import patch
from core_engine.models.factory import ModelFactory


@pytest.mark.parametrize("prefix,expected_class_name", [
    ("lightgbm", "LightGBMWrapper"),
    ("xgboost", "XGBoostWrapper"),
    ("catboost", "CatBoostWrapper"),
    ("extratrees", "ExtraTreesWrapper"),
    ("knn", "KNNWrapper"),
    ("logreg", "LogRegWrapper"),
    ("randomforest", "RandomForestWrapper"),
    ("ridge", "RidgeWrapper"),
    ("sarimax", "SARIMAXWrapper"),
    ("svm", "SVMWrapper"),
])
def test_all_model_wrappers_instantiation(prefix, expected_class_name):
    model_id = f"{prefix}_v1"
    test_path = "dummy.pkl"
    with patch("joblib.load") as mock_load:
        wrapper = ModelFactory.get_wrapper(model_id, test_path)
        assert wrapper.__class__.__name__ == expected_class_name


def test_model_factory_unknown_prefix():
    with pytest.raises(ValueError, match="Unknown model prefix: unknown"):
        ModelFactory.get_wrapper("unknown_v1", "dummy.pkl")
