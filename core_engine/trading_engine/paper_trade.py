import os
import time
import uuid
import random
from pydantic import BaseModel, ConfigDict
from filelock import FileLock
from core_engine.storage.sqlite_conn import get_sqlite_conn

REGISTRY_DB_PATH = os.path.join(os.path.dirname(__file__), '../../data/registry.db')
LOCK_PATH = REGISTRY_DB_PATH + ".lock"

class PaperTradeRecord(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str
    symbol: str
    side: str
    size: float
    fill_price: float
    timestamp: int

class OKXPaperTrader:
    def __init__(self):
        self._init_db()

    def _init_db(self):
        with FileLock(LOCK_PATH, timeout=30):
            conn = get_sqlite_conn(REGISTRY_DB_PATH)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS paper_trades (
                    id TEXT PRIMARY KEY,
                    symbol TEXT,
                    side TEXT,
                    size DOUBLE,
                    fill_price DOUBLE,
                    timestamp BIGINT
                )
            """)
            conn.commit()
            conn.close()

    def place_market_order(self, symbol: str, side: str, size: float) -> dict:
        """
        Simulates placing a market order on OKX Demo.
        Randomly generates a simulated fill price based on a mock base price and slippage.
        """
        # Mock base price based on symbol (dummy logic)
        base_price = 90000.0 if 'BTC' in symbol else 3000.0
        
        # Simulate small slippage (e.g., up to 0.1%)
        slippage_pct = random.uniform(-0.001, 0.001)
        fill_price = base_price * (1 + slippage_pct)
        fill_price = round(fill_price, 2)
        
        order_id = str(uuid.uuid4())
        timestamp = int(time.time())
        
        # Create and validate record
        record = PaperTradeRecord(
            id=order_id,
            symbol=symbol,
            side=side,
            size=size,
            fill_price=fill_price,
            timestamp=timestamp
        )
        
        # Log to registry.db
        with FileLock(LOCK_PATH, timeout=30):
            conn = get_sqlite_conn(REGISTRY_DB_PATH)
            conn.execute("""
                INSERT INTO paper_trades (id, symbol, side, size, fill_price, timestamp)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (record.id, record.symbol, record.side, record.size, record.fill_price, record.timestamp))
            conn.commit()
            conn.close()
            
        return {
            "order_id": order_id,
            "symbol": symbol,
            "side": side,
            "size": size,
            "fill_price": fill_price,
            "timestamp": timestamp
        }
