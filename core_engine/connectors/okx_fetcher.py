import time
import requests
import urllib3
import logging

urllib3.disable_warnings()

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

OKX_API_URL = "https://www.okx.com/api/v5/market/history-candles"
MAX_RETRIES = 3

def fetch_klines(after_ts: int, before_ts: int = None, inst_id: str = "BTC-USDT", bar: str = "1m", limit: int = 100):
    """
    Fetch candles from OKX API with retry backoff.
    after_ts and before_ts are in milliseconds.
    Note OKX uses 'after' to mean older in time than the ID (timestamp), and 'before' to mean newer.
    But for standard interval we typically fetch before a certain timestamp.
    """
    params = {
        "instId": inst_id,
        "bar": bar,
        "limit": limit
    }
    
    # In OKX API:
    # after: Pagination of data to return records earlier than the requested ts
    # before: Pagination of data to return records newer than the requested ts
    if after_ts:
        params["after"] = after_ts
    if before_ts:
        params["before"] = before_ts

    retries = 0
    while retries < MAX_RETRIES:
        try:
            response = requests.get(OKX_API_URL, params=params, timeout=10, verify=False)
            response.raise_for_status()
            data = response.json()
            if data.get("code") == "0":
                candles = []
                for row in data.get("data", []):
                    # row: [ts, open, high, low, close, vol, volCcy, volCcyQuote, confirm]
                    candles.append({
                        "ts": int(row[0]),
                        "open": float(row[1]),
                        "high": float(row[2]),
                        "low": float(row[3]),
                        "close": float(row[4]),
                        "volume": float(row[5])
                    })
                return candles
            else:
                logger.error(f"OKX API error: {data.get('msg')}")
        except requests.exceptions.RequestException as e:
            logger.error(f"Request failed: {e}")
        
        retries += 1
        time.sleep(2 ** (retries - 1))  # Exponential backoff: 1s, 2s, 4s
        
    raise Exception("Failed to fetch OKX candles after max retries")
