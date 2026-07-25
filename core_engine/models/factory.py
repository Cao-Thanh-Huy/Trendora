import importlib


class ModelFactory:
    _registry = {
        "lightgbm": ("core_engine.models.model_lightgbm", "LightGBMWrapper"),
        "xgboost": ("core_engine.models.model_xgboost", "XGBoostWrapper"),
        "catboost": ("core_engine.models.model_catboost", "CatBoostWrapper"),
        "extratrees": ("core_engine.models.model_extratrees", "ExtraTreesWrapper"),
        "knn": ("core_engine.models.model_knn", "KNNWrapper"),
        "logreg": ("core_engine.models.model_logreg", "LogRegWrapper"),
        "randomforest": ("core_engine.models.model_randomforest", "RandomForestWrapper"),
        "ridge": ("core_engine.models.model_ridge", "RidgeWrapper"),
        "sarimax": ("core_engine.models.model_sarimax", "SARIMAXWrapper"),
        "svm": ("core_engine.models.model_svm", "SVMWrapper"),
    }

    @classmethod
    def get_all_prefixes(cls):
        return list(cls._registry.keys())

    @classmethod
    def get_wrapper(cls, model_id: str, artifact_path: str):
        prefix = model_id.split("_")[0]
        if prefix not in cls._registry:
            raise ValueError(f"Unknown model prefix: {prefix}")

        module_name, class_name = cls._registry[prefix]
        module = importlib.import_module(module_name)
        wrapper_class = getattr(module, class_name)

        return wrapper_class(artifact_path)


def get_all_prefixes():
    return ModelFactory.get_all_prefixes()

