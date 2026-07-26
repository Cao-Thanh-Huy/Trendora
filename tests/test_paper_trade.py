import os
import pytest
import sqlite3
from core_engine.trading_engine.paper_trade import OKXPaperTrader, REGISTRY_DB_PATH

def test_place_market_order_saves_to_db():
    # Arrange
    trader = OKXPaperTrader()
    
    # Act
    result = trader.place_market_order(symbol="BTC-USDT", side="buy", size=0.5)
    
    # Assert
    assert "order_id" in result
    assert result["symbol"] == "BTC-USDT"
    assert result["side"] == "buy"
    assert result["size"] == 0.5
    assert result["fill_price"] > 0
    
    # Verify in DB
    from core_engine.storage.sqlite_conn import get_sqlite_conn
    conn = get_sqlite_conn(REGISTRY_DB_PATH)
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM paper_trades WHERE id = ?", (result["order_id"],))
    row = cursor.fetchone()
    conn.close()
    
    assert row is not None
    # row format: id, symbol, side, size, fill_price, timestamp
    assert row[0] == result["order_id"]
    assert row[1] == "BTC-USDT"
    assert row[2] == "buy"
    assert row[3] == 0.5
    assert row[4] == result["fill_price"]
    assert row[5] == result["timestamp"]
