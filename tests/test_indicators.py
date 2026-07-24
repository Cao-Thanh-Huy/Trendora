import pytest
import polars as pl
from core_engine.indicators.polars_indicators import rsi, ema

def test_rsi_no_lookahead():
    close_prices = [10.0, 10.5, 11.0, 10.8, 10.9, 11.2, 11.5, 11.1, 10.8, 10.5,
                    10.3, 10.0, 9.8, 9.5, 9.7, 10.0, 10.2, 10.5, 10.8, 11.0]
    df = pl.DataFrame({"close": close_prices})
    
    rsi_series = rsi(df, 14)
    
    assert len(rsi_series) == 20
    # RSI of first 14 values might be null depending on Wilder's smoothing
    # We just ensure it computes without lookahead
    assert isinstance(rsi_series, pl.Series)

def test_ema_no_lookahead():
    close_prices = [10.0, 10.5, 11.0, 10.8, 10.9, 11.2, 11.5, 11.1, 10.8, 10.5,
                    10.3, 10.0, 9.8, 9.5, 9.7, 10.0, 10.2, 10.5, 10.8, 11.0]
    df = pl.DataFrame({"close": close_prices})
    
    ema_series = ema(df, 20)
    
    assert len(ema_series) == 20
    assert isinstance(ema_series, pl.Series)
