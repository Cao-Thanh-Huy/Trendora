# 07 — Aggregator (Ensemble / "Signal Fusion")

## Mục đích
Tổng hợp 10 prediction từ Predict Service thành **1 tín hiệu cuối cùng** cho xu hướng H1 tiếp theo.

## Phương pháp: Weighted voting theo rolling performance
- Trọng số mỗi model = performance gần đây (VD: rolling accuracy hoặc Sharpe 7 ngày, tính qua Evaluation Engine trên lịch sử `predictions_raw` vs `labels_h1` thật).
- Model nào đang chính xác gần đây → trọng số cao hơn.

```python
def compute_weights(lookback_days: int = 7) -> dict[str, float]:
    history = registry.get_predictions_with_actuals(lookback_days)
    weights = {}
    for model_id, preds_actuals in history.groupby_model():
        score = evaluate(preds_actuals.predictions, preds_actuals.actuals, ...)["accuracy"]
        weights[model_id] = score
    # normalize về tổng = 1
    total = sum(weights.values())
    return {k: v/total for k, v in weights.items()}

def aggregate(predictions_raw: list[dict], weights: dict[str, float]) -> dict:
    # weighted vote theo 3 lớp
    scores = {"up": 0.0, "down": 0.0, "flat": 0.0}
    for p in predictions_raw:
        scores[p["prediction"]] += weights[p["model_id"]] * p["confidence"]
    final_direction = max(scores, key=scores.get)
    return {
        "direction": final_direction,
        "confidence": scores[final_direction],
        "contributing_models": [p["model_id"] for p in predictions_raw],
        "weights_used": weights,
    }
```

## Output schema (`registry.db`)
```sql
CREATE TABLE final_signals (
    timestamp BIGINT PRIMARY KEY,
    direction TEXT,
    confidence DOUBLE,
    contributing_models_json TEXT,
    weights_used_json TEXT
);
```

## Nâng cấp sau (không bắt buộc ở v5)
- Stacking (meta-model: train 1 LogisticRegression nhận 10 prediction làm input) — chỉ làm khi đã tích lũy đủ lịch sử predictions (VD: vài tháng data thật).

## Checklist implementation
- [ ] Viết `compute_weights(lookback_days)` — dùng Evaluation Engine, không viết tính accuracy riêng
- [ ] Viết `aggregate(predictions_raw, weights)`
- [ ] Lưu `final_signals` sau mỗi giờ
- [ ] Cache `weights` trong ngày (không cần tính lại mỗi giờ nếu tốn compute — cân nhắc tính lại 1 lần/ngày, config được)
