import polars as pl
import numpy as np
from sklearn.metrics import accuracy_score, f1_score

def calculate_metrics(predictions: pl.Series, actuals: pl.Series, returns: pl.Series) -> dict:
    y_pred_str = predictions.to_list()
    y_true_str = actuals.to_list()
    
    acc = accuracy_score(y_true_str, y_pred_str)
    # Using macro avg for F1 as classes are up/down/flat
    f1 = f1_score(y_true_str, y_pred_str, average="macro")
    
    dir_map = {"up": 1, "down": -1, "flat": 0}
    y_pred_num = np.array([dir_map.get(x, 0) for x in y_pred_str])
    ret = returns.to_numpy()
    
    strategy_returns = ret * y_pred_num
    
    mean_ret = np.mean(strategy_returns)
    std_ret = np.std(strategy_returns)
    
    if std_ret > 1e-8:
        sharpe = (mean_ret / std_ret) * np.sqrt(252 * 24 * 60)
    else:
        sharpe = 0.0
        
    return {
        "accuracy": acc,
        "f1_macro": f1,
        "sharpe_ratio": sharpe
    }
