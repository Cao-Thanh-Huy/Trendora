import polars as pl
import numpy as np
from .metrics import calculate_metrics
from .walk_forward import generate_expanding_windows
from .cost_model import apply_trading_costs

def evaluate(predictions: pl.Series, actuals: pl.Series, prices: pl.Series, n_splits: int = 5, taker_fee_pct: float = 0.0005, spread_pct: float = 0.0001) -> dict:
    data_len = len(predictions)
    
    price_arr = prices.to_numpy()
    returns_arr = np.zeros_like(price_arr)
    if len(price_arr) > 1:
        returns_arr[1:] = (price_arr[1:] - price_arr[:-1]) / price_arr[:-1]
    returns = pl.Series("returns", returns_arr)
    
    net_returns = apply_trading_costs(returns, predictions, taker_fee_pct, spread_pct)
    overall_metrics = calculate_metrics(predictions, actuals, net_returns)
    
    windows = generate_expanding_windows(data_len, n_splits)
    window_metrics = []
    
    for train_idx, test_idx in windows:
        test_pred = predictions.gather(test_idx)
        test_actual = actuals.gather(test_idx)
        test_ret = net_returns.gather(test_idx)
        
        metrics = calculate_metrics(test_pred, test_actual, test_ret)
        window_metrics.append(metrics)
        
    return {
        "overall": overall_metrics,
        "windows": window_metrics
    }
