import importlib
import json
import logging
import time
from typing import Optional

from core_engine.models.factory import get_all_prefixes, ModelFactory
from core_engine.models.registry import (
    insert_training_placeholder,
    update_model_status,
    get_all_models,
    cleanup_old_logs,
)
from core_engine.backtest.run_backtest import compute_backtest
from core_engine.backtest.promoter import evaluate_and_promote

logger = logging.getLogger(__name__)


def run_weekly_pipeline(max_retries: int = 3, retry_delay: float = 1.0):
    """
    Weekly Orchestrator Job:
    1. Fetches list of model prefixes from ModelFactory.
    2. Sets each model's status to TRAINING in registry.db.
    3. Attempts to train each model (retrying up to max_retries on failure).
    4. If training fails after all retries, marks status as FAILED and continues to next prefix.
    5. On successful training, runs backtest and evaluates promotion against the current active model.
    """
    prefixes = get_all_prefixes()
    logger.info(f"Starting weekly pipeline for {len(prefixes)} model prefixes: {prefixes}")

    for prefix in prefixes:
        model_id = f"{prefix}_v1"
        logger.info(f"--- Processing {model_id} ---")

        # Step A: Capture old model state before overwriting
        all_models = get_all_models()
        old_model = next((m for m in all_models if m.id.startswith(prefix) and m.status == "active"), None)
        old_model_id = old_model.id if old_model else None
        win_rate_old = 0.0
        if old_model and old_model.metrics_json:
            try:
                old_m_data = json.loads(old_model.metrics_json)
                win_rate_old = float(old_m_data.get("win_rate", 0.0))
            except Exception:
                pass

        # Step B: Mark status as TRAINING in registry.db
        insert_training_placeholder(model_id)

        # Step B: Train with retry logic
        trained_successfully = False
        last_error: Optional[Exception] = None

        for attempt in range(1, max_retries + 1):
            try:
                logger.info(f"Training attempt {attempt}/{max_retries} for {model_id}")
                module_name, _ = ModelFactory._registry[prefix]
                module = importlib.import_module(module_name)
                if hasattr(module, "train_model"):
                    module.train_model()
                    trained_successfully = True
                else:
                    logger.warning(f"No train_model function found in module {module_name}")
                break
            except Exception as e:
                last_error = e
                logger.warning(f"Attempt {attempt} failed for {model_id}: {e}")
                if attempt < max_retries:
                    time.sleep(retry_delay)

        if not trained_successfully:
            logger.error(f"Failed to train {model_id} after {max_retries} attempts: {last_error}")
            update_model_status(model_id, "FAILED")
            continue

        # Step C: Backtest and Evaluate Promotion
        try:
            win_rate_new, equity_df = compute_backtest(model_id)

            # Fallback for win_rate_new if compute_backtest returns 0.0 but metrics_json has win_rate
            if win_rate_new == 0.0:
                all_models = get_all_models()
                target_m = next((m for m in all_models if m.id == model_id), None)
                if target_m and target_m.metrics_json:
                    try:
                        m_data = json.loads(target_m.metrics_json)
                        win_rate_new = float(m_data.get("win_rate", 0.0))
                    except Exception:
                        pass

            # Evaluate Promotion against captured old model

            evaluate_and_promote(
                new_model_id=model_id,
                old_model_id=old_model_id,
                win_rate_new=win_rate_new,
                win_rate_old=win_rate_old,
                algorithm_prefix=prefix
            )
            logger.info(f"Successfully evaluated and promoted/rejected {model_id}")

        except Exception as e:
            logger.error(f"Backtest/Promotion failed for {model_id}: {e}")
            update_model_status(model_id, "FAILED")

    try:
        cleanup_old_logs(604800)
        logger.info("Cleaned up old logs successfully.")
    except Exception as e:
        logger.error(f"Failed to clean up old logs: {e}")

    logger.info("Weekly pipeline job completed.")
