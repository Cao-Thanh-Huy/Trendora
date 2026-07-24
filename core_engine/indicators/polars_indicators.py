import polars as pl

def rsi(df: pl.DataFrame, window: int = 14) -> pl.Series:
    # Calculate price differences
    delta = df["close"].diff()
    
    # Get up and down moves
    up = delta.clip(lower_bound=0)
    down = (-delta.clip(upper_bound=0))
    
    # Use alpha=1/window for Wilder's smoothing
    roll_up = up.ewm_mean(alpha=1.0/window, adjust=False)
    roll_down = down.ewm_mean(alpha=1.0/window, adjust=False)
    
    # Calculate RS and RSI
    rs = roll_up / roll_down
    rsi_series = 100.0 - (100.0 / (1.0 + rs))
    
    return rsi_series

def ema(df: pl.DataFrame, span: int = 20) -> pl.Series:
    return df["close"].ewm_mean(span=span, adjust=False)
