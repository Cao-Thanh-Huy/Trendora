import pytest
from core_engine.trading_engine.position_sizing import calculate_position_size

def test_calculate_position_size_default_risk():
    balance = 10000.0
    current_price = 50000.0
    # risk is 0.01
    # 10000 * 0.01 = 100
    # 100 / 50000 = 0.002
    assert calculate_position_size(balance, current_price) == pytest.approx(0.002)

def test_calculate_position_size_custom_risk():
    balance = 5000.0
    current_price = 2000.0
    risk_pct = 0.05
    # 5000 * 0.05 = 250
    # 250 / 2000 = 0.125
    assert calculate_position_size(balance, current_price, risk_pct=risk_pct) == pytest.approx(0.125)

def test_calculate_position_size_zero_balance():
    balance = 0.0
    current_price = 50000.0
    assert calculate_position_size(balance, current_price) == 0.0
