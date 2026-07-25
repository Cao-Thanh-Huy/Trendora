import sys
import os
import logging
from core_engine.jobs.weekly_pipeline import run_weekly_pipeline
from core_engine.models.registry import init_registry_db

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

if __name__ == "__main__":
    init_registry_db()
    logging.info("Starting weekly pipeline manually...")
    run_weekly_pipeline(max_retries=1)
    logging.info("Done.")
