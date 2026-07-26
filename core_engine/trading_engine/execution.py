import time
import os
from filelock import FileLock
from core_engine.trading_engine.paper_trade import OKXPaperTrader
from core_engine.trading_engine.position_sizing import calculate_position_size
from core_engine.storage.sqlite_conn import get_sqlite_conn

REGISTRY_DB_PATH = os.path.join(os.path.dirname(__file__), '../../data/registry.db')
LOCK_PATH = REGISTRY_DB_PATH + ".lock"

def execute_open_position(symbol: str, direction: int, confidence: float):
    """
    Executes an open position logic.
    - Translate direction (1, -1) to BUY/SELL. If flat or 0, do nothing.
    - Calculate position size (mocked balance and price).
    - Call OKXPaperTrader().place_market_order() with max 3 retries, 5s apart.
    """
    if direction not in (1, -1):
        return
        
    side = 'BUY' if direction == 1 else 'SELL'
    
    # Balance and price are mocked as per requirement context missing them
    balance = 10000.0
    current_price = 90000.0 if 'BTC' in symbol else 3000.0
    
    try:
        # Use confidence as risk_pct
        size = calculate_position_size(balance, current_price, risk_pct=confidence)
    except Exception:
        # Fallback if calculate_position_size fails
        size = 0.01

    if size <= 0:
        return
        
    trader = OKXPaperTrader()
    
    retries = 3
    for attempt in range(retries):
        try:
            trader.place_market_order(symbol, side, size)
            return
        except Exception as e:
            if attempt < retries - 1:
                time.sleep(5)
            else:
                raise e

def execute_close_position(symbol: str):
    """
    Executes a close position logic.
    - Find current open position by querying paper_trades.
    - If sum is 0, do nothing.
    - If sum > 0, SELL that size. If sum < 0, BUY that size.
    - Infinite retries, 2s apart until success.
    """
    with FileLock(LOCK_PATH, timeout=30):
        conn = get_sqlite_conn(REGISTRY_DB_PATH)
        cursor = conn.execute("""
            SELECT SUM(CASE WHEN side='BUY' THEN size ELSE -size END) 
            FROM paper_trades 
            WHERE symbol = ?
        """, (symbol,))
        row = cursor.fetchone()
        conn.close()
        
    if row is None or row[0] is None:
        return
        
    net_size = row[0]
    
    if abs(net_size) < 1e-8:
        return
        
    side = 'SELL' if net_size > 0 else 'BUY'
    size_to_close = abs(net_size)
    
    trader = OKXPaperTrader()
    
    while True:
        try:
            trader.place_market_order(symbol, side, size_to_close)
            return
        except Exception:
            time.sleep(2)
