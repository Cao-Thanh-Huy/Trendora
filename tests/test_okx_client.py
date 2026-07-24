import pytest
import requests_mock
from core_engine.connectors.okx_client import fetch_okx_candles, OKX_API_URL

def test_fetch_okx_candles_success():
    mock_data = {
        "code": "0",
        "msg": "",
        "data": [
            ["1672531200000", "16500.1", "16510.5", "16490.0", "16505.2", "10.5", "10.5", "173250.0", "1"]
        ]
    }
    
    with requests_mock.Mocker() as m:
        m.get(OKX_API_URL, json=mock_data)
        
        candles = fetch_okx_candles(after_ts=1672531200000)
        
        assert len(candles) == 1
        assert candles[0]["ts"] == 1672531200000
        assert candles[0]["open"] == 16500.1
        assert candles[0]["high"] == 16510.5
        assert candles[0]["low"] == 16490.0
        assert candles[0]["close"] == 16505.2
        assert candles[0]["volume"] == 10.5

def test_fetch_okx_candles_retry_failure():
    with requests_mock.Mocker() as m:
        m.get(OKX_API_URL, status_code=500)
        
        with pytest.raises(Exception, match="Failed to fetch OKX candles after max retries"):
            fetch_okx_candles(after_ts=1672531200000)
