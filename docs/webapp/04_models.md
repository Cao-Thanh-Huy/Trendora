# Webapp 04 — Models

## Mục đích
Xem 10 model active, trạng thái, kết quả HPO từng model, trigger train thủ công.

## UI Elements
- **Model grid** (10 card): tên model, status (active/shadow/retired), version, ngày train cuối, metric chính (Sharpe/F1).
- **Model detail** (click vào 1 model): best hyperparameters từ Optuna, toàn bộ metrics, link sang trang Model Metrics để so sánh.
- **Trigger manual train**: nút train lại 1 model cụ thể hoặc toàn bộ 10 model.

## Data source
- `GET /api/models` (list 10 model + summary)
- `GET /api/models/{model_id}` (detail)
- `POST /api/models/{model_id}/train` hoặc `POST /api/models/train_all`

## Checklist
- [ ] Component `ModelGrid` (10 card, status badge màu theo trạng thái)
- [ ] Component `ModelDetailPanel`
- [ ] Backend route `models.py` — trigger train chạy async (không block request), trả `job_id`
