import polars as pl
import numpy as np
from sklearn.metrics import accuracy_score, f1_score

def calculate_metrics(predictions: pl.Series, actuals: pl.Series, returns: pl.Series) -> dict:
    y_pred = predictions.to_numpy()
    y_true = actuals.to_numpy()
    ret = returns.to_numpy()
    
    acc = accuracy_score(y_true, y_pred)
    f1 = f1_score(y_true, y_pred, average="macro")
    
    strategy_returns = ret * y_pred
    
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
