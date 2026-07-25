import pytest
from unittest.mock import patch, MagicMock
from core_engine.models.registry import PredictionRecord, FinalSignalRecord
from core_engine.aggregator.ensemble import aggregate
import json

def test_aggregate_with_surviving_models():
    # Giả sử chúng ta có 3 models tham gia nhưng 1 model bị crash và không có trong predictions_raw
    # M1 và M2 sống sót, M3 bị crash
    predictions_raw = [
        PredictionRecord(timestamp=1000, model_id="M1", prediction="up", confidence=0.8),
        PredictionRecord(timestamp=1000, model_id="M2", prediction="up", confidence=0.7),
    ]
    
    # Trọng số trước chuẩn hóa:
    # Tổng các trọng số này là 0.2 + 0.3 + 0.5 = 1.0 (nhưng M3 crash nên chỉ dùng M1, M2)
    weights = {
        "M1": 0.2,
        "M2": 0.3,
        "M3": 0.5  # M3 không có trong predictions_raw
    }

    with patch('core_engine.aggregator.ensemble.save_final_signal') as mock_save:
        aggregate(1000, predictions_raw, weights)
        
        mock_save.assert_called_once()
        record: FinalSignalRecord = mock_save.call_args[0][0]
        
        # M1 và M2 còn sống, tổng trọng số là 0.2 + 0.3 = 0.5
        # Trọng số sau chuẩn hóa:
        # M1 = 0.2 / 0.5 = 0.4
        # M2 = 0.3 / 0.5 = 0.6
        # Tổng = 1.0
        
        weights_used = json.loads(record.weights_used_json)
        assert round(weights_used["M1"], 2) == 0.4
        assert round(weights_used["M2"], 2) == 0.6
        
        # Dự đoán: cả 2 cùng dự đoán up.
        assert record.direction == "up"
        
        # Confidence cuối cùng:
        # 0.4 * 0.8 + 0.6 * 0.7 = 0.32 + 0.42 = 0.74
        assert round(record.confidence, 2) == 0.74
