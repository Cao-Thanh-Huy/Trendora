import polars as pl
from typing import List, Dict, Any
from core_engine.indicators import polars_indicators

def parse_feature_json(feature_list: List[Dict[str, Any]]) -> List[pl.Expr]:
    exprs = []
    for feat in feature_list:
        name = feat.get("name")
        fn = feat.get("fn")
        params = feat.get("params", {})
        
        if fn == "rsi":
            expr = polars_indicators.pl_rsi(**params)
        elif fn == "ema":
            expr = polars_indicators.pl_ema_cross(**params)
        elif fn == "macd":
            expr = polars_indicators.pl_macd(**params)
        elif fn == "bb":
            expr = polars_indicators.pl_bollinger_bands(**params)
        elif fn == "base":
            expr = pl.col(params.get("column", name))
        else:
            raise ValueError(f"Unknown function: {fn}")
            
        exprs.append(expr.alias(name))
    return exprs
