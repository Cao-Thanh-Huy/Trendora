# 06 — Predict Service

## Mục đích
Chạy 10 model active trên feature mới nhất, ngay khi cây H1 vừa đóng.

## Trigger
- Chạy **sau** DataHub đã tính xong feature mới (bước 2-3 trong timing flow, `00_overview.md`) — cùng trong Core Engine, gọi tuần tự, không cần message queue.

## Flow
```python
def run_predict():
    latest_features = datahub.get_latest_features_row()   # dòng feature mới nhất
    active_models = registry.get_active_models()           # 10 model, status='active'
    results = []
    for model in active_models:
        pred, confidence = model.predict(latest_features)
        results.append({"model_id": model.id, "prediction": pred, "confidence": confidence})
    registry.save_predictions(timestamp=now(), results=results)
    return results
```

## Output schema (`registry.db`)
```sql
CREATE TABLE predictions_raw (
    timestamp BIGINT,
    model_id TEXT,
    prediction TEXT,     -- 'up' | 'down' | 'flat'
    confidence DOUBLE,
    PRIMARY KEY (timestamp, model_id)
);
```

## Checklist implementation
- [ ] Viết `load_active_models() -> list[ModelWrapper]` (load artifact `.pkl` + scaler nếu có, từ path trong `registry.db`)
- [ ] Viết `predict_single(model, features_row) -> (prediction, confidence)` — chuẩn hóa input nếu model cần scaler
- [ ] Viết `run_predict()` orchestrate toàn bộ 10 model
- [ ] Đảm bảo lỗi ở 1 model không làm crash toàn bộ (try/except per model, log lỗi, model đó bị skip giờ đó)
- [ ] Đăng ký vào Core Engine, chạy ngay sau DataHub compute xong (không cần scheduler riêng)
