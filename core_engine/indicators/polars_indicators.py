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

def pl_rsi(window: int = 14) -> pl.Expr:
    delta = pl.col("close").diff()
    up = delta.clip(lower_bound=0)
    down = (-delta.clip(upper_bound=0))
    roll_up = up.ewm_mean(alpha=1.0/window, adjust=False)
    roll_down = down.ewm_mean(alpha=1.0/window, adjust=False)
    rs = roll_up / roll_down
    return 100.0 - (100.0 / (1.0 + rs))

def pl_ema_cross(fast: int, slow: int) -> pl.Expr:
    return pl.col("close").ewm_mean(span=fast, adjust=False) - pl.col("close").ewm_mean(span=slow, adjust=False)

def pl_macd(fast: int = 12, slow: int = 26, signal: int = 9) -> pl.Expr:
    macd_line = pl.col("close").ewm_mean(span=fast, adjust=False) - pl.col("close").ewm_mean(span=slow, adjust=False)
    signal_line = macd_line.ewm_mean(span=signal, adjust=False)
    return macd_line - signal_line

def pl_bollinger_bands(window: int = 20, num_std: float = 2.0) -> pl.Expr:
    sma = pl.col("close").rolling_mean(window_size=window)
    std = pl.col("close").rolling_std(window_size=window)
    return (pl.col("close") - sma) / (num_std * std)
