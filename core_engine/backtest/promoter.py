import time
import uuid
import logging
from datetime import datetime
from typing import Optional

from core_engine.models.registry import (
    PromotionLogRecord,
    update_model_status,
    save_promotion_log,
    enforce_model_retention,
)

logger = logging.getLogger(__name__)

def evaluate_and_promote(
    new_model_id: str,
    old_model_id: Optional[str],
    win_rate_new: float,
    win_rate_old: float = 0.0,
    algorithm_prefix: Optional[str] = None
) -> bool:
    """
    Evaluates a newly trained model against the current old model.
    If win_rate_new > win_rate_old (or win_rate_new > 0 when no old model exists),
    promotes the new model to 'active', logs a PROMOTED record, and enforces top 3 retention.
    Otherwise, logs a REJECTED record with a warning flag.
    """
    if old_model_id is None:
        is_promoted = win_rate_new > 0.0
    else:
        is_promoted = win_rate_new > win_rate_old

    if is_promoted:
        update_model_status(new_model_id, "active")
        log_status = "PROMOTED"
        if old_model_id:
            reason = f"Win rate improved from {win_rate_old:.4f} to {win_rate_new:.4f}"
        else:
            reason = f"Initial model promoted with win rate {win_rate_new:.4f}"
        warning = False
    else:
        update_model_status(new_model_id, "rejected")
        log_status = "REJECTED"
        reason = f"Win rate {win_rate_new:.4f} did not improve over old model ({win_rate_old:.4f})"
        warning = True

    # Calculate improvement percentage
    if win_rate_old > 0.0:
        improvement_pct = (win_rate_new - win_rate_old) / win_rate_old
    else:
        improvement_pct = win_rate_new

    now_ts = int(time.time() * 1000)
    log_id = f"prom_{uuid.uuid4().hex[:12]}"
    log_date = datetime.now().strftime("%Y-%m-%d")

    log_record = PromotionLogRecord(
        id=log_id,
        model_id=new_model_id,
        date=log_date,
        status=log_status,
        reason=reason,
        win_rate_old=float(win_rate_old),
        win_rate_new=float(win_rate_new),
        improvement_pct=float(improvement_pct),
        warning=warning,
        timestamp=now_ts
    )
    save_promotion_log(log_record)

    # Determine algorithm prefix and enforce Top 3 retention
    if algorithm_prefix:
        prefix = algorithm_prefix
    elif "_" in new_model_id:
        prefix = new_model_id.rsplit("_", 1)[0]
    else:
        prefix = new_model_id

    enforce_model_retention(prefix, max_retained=3)

    return is_promoted
