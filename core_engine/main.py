import logging
from apscheduler.schedulers.background import BackgroundScheduler
from core_engine.jobs.weekly_pipeline import run_weekly_pipeline

logger = logging.getLogger(__name__)

scheduler = BackgroundScheduler()


def init_scheduler():
    """Initializes and registers core engine background jobs."""
    if not scheduler.get_job("run_weekly_pipeline"):
        scheduler.add_job(
            run_weekly_pipeline,
            trigger="cron",
            day_of_week="sun",
            hour=0,
            minute=0,
            id="run_weekly_pipeline",
            replace_existing=True
        )
        logger.info("Registered run_weekly_pipeline job with APScheduler (Sunday at 00:00).")
    return scheduler


# Initialize scheduler on module import
init_scheduler()

if __name__ == "__main__":
    scheduler.start()
    print("Core Engine Scheduler started. Press Ctrl+C to exit.")
    try:
        import time
        while True:
            time.sleep(1)
    except (KeyboardInterrupt, SystemExit):
        scheduler.shutdown()
