import polars as pl
import numpy as np
from .metrics import calculate_metrics
from .walk_forward import generate_expanding_windows
from .cost_model import apply_trading_costs

def evaluate(predictions: pl.Series, actuals: pl.Series, prices: pl.Series, n_splits: int = 5, taker_fee_pct: float = 0.0005, spread_pct: float = 0.0001, slippage_pct: float = 0.0005) -> dict:
    data_len = len(predictions)
    
    price_arr = prices.to_numpy()
    returns_arr = np.zeros_like(price_arr)
    if len(price_arr) > 1:
        returns_arr[1:] = (price_arr[1:] - price_arr[:-1]) / price_arr[:-1]
    returns = pl.Series("returns", returns_arr)
    
    dir_map = {"up": 1, "down": -1, "flat": 0}
    pos_arr = np.array([dir_map.get(x, 0) for x in predictions.to_list()])
    positions_num = pl.Series("positions", pos_arr)
    
    net_returns = apply_trading_costs(returns, positions_num, taker_fee_pct, spread_pct, slippage_pct)
    overall_metrics = calculate_metrics(predictions, actuals, net_returns)
    overall_metrics["combined_score"] = overall_metrics.get("accuracy", 0) * 0.7 + overall_metrics.get("f1_macro", 0) * 0.3
    
    windows = generate_expanding_windows(data_len, n_splits)
    window_metrics = []
    
    for train_idx, test_idx in windows:
        test_pred = predictions.gather(test_idx)
        test_actual = actuals.gather(test_idx)
        test_ret = net_returns.gather(test_idx)
        
        metrics = calculate_metrics(test_pred, test_actual, test_ret)
        metrics["combined_score"] = metrics.get("accuracy", 0) * 0.7 + metrics.get("f1_macro", 0) * 0.3
        window_metrics.append(metrics)
        
    return {
        "overall": overall_metrics,
        "windows": window_metrics
    }
