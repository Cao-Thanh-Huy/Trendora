import polars as pl
import pytest
import numpy as np
from sklearn.metrics import accuracy_score

from core_engine.evaluation_engine.metrics import calculate_metrics
from core_engine.evaluation_engine.walk_forward import generate_expanding_windows
from core_engine.evaluation_engine.cost_model import apply_trading_costs
from core_engine.evaluation_engine.core import evaluate

def test_calculate_metrics():
    predictions = pl.Series("pred", [1, 0, 1, 1, 0])
    actuals = pl.Series("actual", [1, 0, 0, 1, 0])
    returns = pl.Series("returns", [0.01, -0.01, -0.02, 0.03, -0.01])
    
    metrics = calculate_metrics(predictions, actuals, returns)
    
    assert "accuracy" in metrics
    assert "f1_macro" in metrics
    assert "sharpe_ratio" in metrics
    
    acc = accuracy_score(actuals.to_list(), predictions.to_list())
    assert metrics["accuracy"] == pytest.approx(acc)

def test_generate_expanding_windows():
    data_len = 100
    n_splits = 3
    windows = generate_expanding_windows(data_len, n_splits=n_splits)
    
    assert len(windows) == n_splits
    for train_idx, test_idx in windows:
        assert max(train_idx) < min(test_idx)
        assert len(set(train_idx).intersection(set(test_idx))) == 0

def test_apply_trading_costs():
    returns = pl.Series("returns", [0.01, 0.02, -0.01])
    positions = pl.Series("positions", [1, -1, -1]) 
    
    net_returns = apply_trading_costs(returns, positions, taker_fee_pct=0.0005, spread_pct=0.0001, slippage_pct=0.0)
    net_returns_with_slippage = apply_trading_costs(returns, positions, taker_fee_pct=0.0005, spread_pct=0.0001, slippage_pct=0.0005)
    
    assert len(net_returns) == 3
    assert net_returns[0] < returns[0]
    assert net_returns[1] < returns[1]
    assert net_returns[2] == returns[2]
    
    assert net_returns_with_slippage[0] < net_returns[0]
    assert net_returns_with_slippage[1] < net_returns[1]
    assert net_returns_with_slippage[2] == net_returns[2]

def test_evaluate():
    predictions = pl.Series("pred", [1, 0, 1, 1, 0] * 20)
    actuals = pl.Series("actual", [1, 0, 0, 1, 0] * 20)
    prices = pl.Series("prices", np.linspace(100, 150, 100))
    
    result = evaluate(predictions, actuals, prices, n_splits=2)
    assert "overall" in result
    assert "windows" in result
    assert "accuracy" in result["overall"]
    assert len(result["windows"]) == 2
