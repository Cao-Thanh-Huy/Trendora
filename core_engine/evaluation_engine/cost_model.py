import polars as pl
import numpy as np

def apply_trading_costs(returns: pl.Series, positions: pl.Series, taker_fee_pct: float = 0.0005, spread_pct: float = 0.0001, slippage_pct: float = 0.0005) -> pl.Series:
    ret_arr = returns.to_numpy()
    pos_arr = positions.to_numpy()
    
    pos_shift = np.zeros_like(pos_arr)
    pos_shift[1:] = pos_arr[:-1]
    
    trades = np.abs(pos_arr - pos_shift)
    cost_per_trade = taker_fee_pct + (spread_pct / 2.0) + slippage_pct
    
    total_costs = trades * cost_per_trade
    net_returns = ret_arr - total_costs
    
    return pl.Series(returns.name, net_returns)
