import pytest
import os
import json
import importlib
from unittest.mock import patch, MagicMock
import pandas as pd

from core_engine.models.registry import (
    init_registry_db,
    get_all_models,
    get_sqlite_conn,
    REGISTRY_DB_PATH
)
from core_engine.models.factory import get_all_prefixes, ModelFactory
from core_engine.jobs.weekly_pipeline import run_weekly_pipeline


@pytest.fixture(autouse=True)
def setup_db():
    init_registry_db()
    with get_sqlite_conn(REGISTRY_DB_PATH) as conn:
        conn.execute("DELETE FROM models")
        conn.execute("DELETE FROM promotion_logs")
        conn.commit()


def test_get_all_prefixes():
    prefixes = get_all_prefixes()
    assert isinstance(prefixes, list)
    assert len(prefixes) == 10
    assert "lightgbm" in prefixes
    assert "xgboost" in prefixes
    assert "catboost" in prefixes


def test_run_weekly_pipeline_success():
    real_import = importlib.import_module

    with patch("core_engine.jobs.weekly_pipeline.get_all_prefixes", return_value=["lightgbm", "xgboost"]):
        mock_train_lgb = MagicMock()
        mock_train_xgb = MagicMock()

        def mock_import(name, *args, **kwargs):
            if name == "core_engine.models.model_lightgbm":
                m = MagicMock()
                m.train_model = mock_train_lgb
                return m
            elif name == "core_engine.models.model_xgboost":
                m = MagicMock()
                m.train_model = mock_train_xgb
                return m
            return real_import(name, *args, **kwargs)

        with patch("importlib.import_module", side_effect=mock_import), \
             patch("core_engine.jobs.weekly_pipeline.compute_backtest", return_value=(0.58, pd.DataFrame())), \
             patch("core_engine.jobs.weekly_pipeline.evaluate_and_promote", return_value=True) as mock_promo:

            run_weekly_pipeline(max_retries=3, retry_delay=0.001)

            assert mock_train_lgb.call_count == 1
            assert mock_train_xgb.call_count == 1
            assert mock_promo.call_count == 2


def test_run_weekly_pipeline_retry_and_failure():
    real_import = importlib.import_module

    with patch("core_engine.jobs.weekly_pipeline.get_all_prefixes", return_value=["lightgbm", "xgboost"]):
        # Lightgbm fails twice then succeeds
        lgb_attempts = 0
        def mock_train_lgb():
            nonlocal lgb_attempts
            lgb_attempts += 1
            if lgb_attempts < 3:
                raise RuntimeError("Temporary LGB failure")

        # Xgboost fails all attempts
        def mock_train_xgb():
            raise RuntimeError("Permanent XGB failure")

        def mock_import(name, *args, **kwargs):
            if name == "core_engine.models.model_lightgbm":
                m = MagicMock()
                m.train_model = mock_train_lgb
                return m
            elif name == "core_engine.models.model_xgboost":
                m = MagicMock()
                m.train_model = mock_train_xgb
                return m
            return real_import(name, *args, **kwargs)

        with patch("importlib.import_module", side_effect=mock_import), \
             patch("core_engine.jobs.weekly_pipeline.compute_backtest", return_value=(0.55, pd.DataFrame())), \
             patch("core_engine.jobs.weekly_pipeline.evaluate_and_promote", return_value=True):

            # Should not crash despite xgboost failing
            run_weekly_pipeline(max_retries=3, retry_delay=0.001)

            assert lgb_attempts == 3

            models = {m.id: m.status for m in get_all_models()}
            assert models.get("xgboost_v1") == "FAILED"


def test_weekly_pipeline_scheduler_integration():
    from core_engine.main import scheduler
    job_names = [job.func.__name__ for job in scheduler.get_jobs()]
    assert "run_weekly_pipeline" in job_names
