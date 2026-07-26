import pytest
from unittest.mock import patch, MagicMock
import time

import core_engine.trading_engine.execution
from core_engine.trading_engine.execution import execute_open_position, execute_close_position

# Let's write the tests for them.

@patch("core_engine.trading_engine.execution.OKXPaperTrader")
@patch("core_engine.trading_engine.execution.time.sleep")
def test_execute_open_position_success(mock_sleep, mock_trader_class):
    from core_engine.trading_engine.execution import execute_open_position
    
    mock_trader = mock_trader_class.return_value
    mock_trader.place_market_order.return_value = {"order_id": "123"}
    
    execute_open_position("BTC-USDT", 1, 0.05)
    
    mock_trader.place_market_order.assert_called_once()
    mock_sleep.assert_not_called()

@patch("core_engine.trading_engine.execution.OKXPaperTrader")
@patch("core_engine.trading_engine.execution.time.sleep")
def test_execute_open_position_retry_success(mock_sleep, mock_trader_class):
    from core_engine.trading_engine.execution import execute_open_position
    
    mock_trader = mock_trader_class.return_value
    # Fail twice, succeed on third
    mock_trader.place_market_order.side_effect = [Exception("error"), Exception("error"), {"order_id": "123"}]
    
    execute_open_position("BTC-USDT", -1, 0.02)
    
    assert mock_trader.place_market_order.call_count == 3
    assert mock_sleep.call_count == 2
    mock_sleep.assert_called_with(5)

@patch("core_engine.trading_engine.execution.OKXPaperTrader")
@patch("core_engine.trading_engine.execution.time.sleep")
def test_execute_open_position_retry_failure(mock_sleep, mock_trader_class):
    from core_engine.trading_engine.execution import execute_open_position
    
    mock_trader = mock_trader_class.return_value
    # Always fail
    mock_trader.place_market_order.side_effect = Exception("error")
    
    with pytest.raises(Exception, match="error"):
        execute_open_position("BTC-USDT", 1, 0.02)
    
    assert mock_trader.place_market_order.call_count == 3
    assert mock_sleep.call_count == 2

@patch("core_engine.trading_engine.execution.OKXPaperTrader")
@patch("core_engine.trading_engine.execution.time.sleep")
def test_execute_open_position_flat(mock_sleep, mock_trader_class):
    from core_engine.trading_engine.execution import execute_open_position
    
    execute_open_position("BTC-USDT", 0, 0.02)
    
    mock_trader_class.return_value.place_market_order.assert_not_called()

@patch("core_engine.trading_engine.execution.OKXPaperTrader")
@patch("core_engine.trading_engine.execution.get_sqlite_conn")
@patch("core_engine.trading_engine.execution.time.sleep")
def test_execute_close_position_success(mock_sleep, mock_get_conn, mock_trader_class):
    from core_engine.trading_engine.execution import execute_close_position
    
    mock_conn = MagicMock()
    mock_get_conn.return_value = mock_conn
    mock_cursor = MagicMock()
    mock_conn.execute.return_value = mock_cursor
    
    # Net size is +2.5 (long position)
    mock_cursor.fetchone.return_value = (2.5,)
    
    execute_close_position("BTC-USDT")
    
    mock_trader_class.return_value.place_market_order.assert_called_once_with("BTC-USDT", "SELL", 2.5)

@patch("core_engine.trading_engine.execution.OKXPaperTrader")
@patch("core_engine.trading_engine.execution.get_sqlite_conn")
@patch("core_engine.trading_engine.execution.time.sleep")
def test_execute_close_position_short(mock_sleep, mock_get_conn, mock_trader_class):
    from core_engine.trading_engine.execution import execute_close_position
    
    mock_conn = MagicMock()
    mock_get_conn.return_value = mock_conn
    mock_cursor = MagicMock()
    mock_conn.execute.return_value = mock_cursor
    
    # Net size is -1.5 (short position)
    mock_cursor.fetchone.return_value = (-1.5,)
    
    execute_close_position("ETH-USDT")
    
    mock_trader_class.return_value.place_market_order.assert_called_once_with("ETH-USDT", "BUY", 1.5)

@patch("core_engine.trading_engine.execution.OKXPaperTrader")
@patch("core_engine.trading_engine.execution.get_sqlite_conn")
@patch("core_engine.trading_engine.execution.time.sleep")
def test_execute_close_position_no_position(mock_sleep, mock_get_conn, mock_trader_class):
    from core_engine.trading_engine.execution import execute_close_position
    
    mock_conn = MagicMock()
    mock_get_conn.return_value = mock_conn
    mock_cursor = MagicMock()
    mock_conn.execute.return_value = mock_cursor
    
    # Net size is 0
    mock_cursor.fetchone.return_value = (0.0,)
    
    execute_close_position("BTC-USDT")
    
    mock_trader_class.return_value.place_market_order.assert_not_called()

@patch("core_engine.trading_engine.execution.OKXPaperTrader")
@patch("core_engine.trading_engine.execution.get_sqlite_conn")
@patch("core_engine.trading_engine.execution.time.sleep")
def test_execute_close_position_retry(mock_sleep, mock_get_conn, mock_trader_class):
    from core_engine.trading_engine.execution import execute_close_position
    
    mock_conn = MagicMock()
    mock_get_conn.return_value = mock_conn
    mock_cursor = MagicMock()
    mock_conn.execute.return_value = mock_cursor
    mock_cursor.fetchone.return_value = (1.0,)
    
    mock_trader = mock_trader_class.return_value
    # Fail 3 times, succeed on 4th
    mock_trader.place_market_order.side_effect = [Exception("err"), Exception("err"), Exception("err"), {"order_id": "123"}]
    
    execute_close_position("BTC-USDT")
    
    assert mock_trader.place_market_order.call_count == 4
    assert mock_sleep.call_count == 3
    mock_sleep.assert_called_with(2)
