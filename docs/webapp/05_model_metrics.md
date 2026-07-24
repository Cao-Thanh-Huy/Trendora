# Webapp 05 — Model Metrics / Comparison

## Mục đích
So sánh toàn bộ metrics (Sharpe, MDD, accuracy, F1...) giữa các model & version — nơi ra quyết định "model nào đang tốt nhất".

## UI Elements
- **Comparison table**: hàng = model, cột = từng metric, sort được theo cột bất kỳ.
- **Radar chart / bar chart**: so sánh trực quan 3-5 model được chọn.
- **Promotion log**: lịch sử các lần promote/reject, kèm cờ "marginal improvement" nếu có (từ `promotion_log` table, xem `08_backtest.md`).

## Data source
- `GET /api/models/metrics_comparison` (trả toàn bộ metric mỗi model, format sẵn cho table)
- `GET /api/models/promotion_log`

## Checklist
- [ ] Component `MetricsComparisonTable` (sortable columns)
- [ ] Component `ComparisonChart` (Recharts radar/bar)
- [ ] Component `PromotionLogTable` — highlight rõ các dòng có `warning=true`
