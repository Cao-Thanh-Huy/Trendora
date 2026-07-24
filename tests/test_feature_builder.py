import polars as pl
from core_engine.indicators.builder import parse_feature_json

def test_parse_feature_json():
    feature_list = [{"name": "rsi_14", "fn": "rsi", "params": {"window": 14}}]
    exprs = parse_feature_json(feature_list)
    assert isinstance(exprs, list)
    assert len(exprs) == 1
    assert isinstance(exprs[0], pl.Expr)
    
    # We can check the string representation of the expression if we want to be exact, 
    # but checking it's a pl.Expr and has the right alias is a good start.
    assert exprs[0].meta.output_name() == "rsi_14"
