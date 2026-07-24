# Webapp 07 — Live Predictions

## Mục đích
Lịch sử prediction từng model theo giờ, so sánh với kết quả thật, accuracy rolling — theo dõi hiệu năng thực tế theo thời gian.

## UI Elements
- **Predictions table**: mỗi hàng = 1 giờ, cột = 10 model + final signal + actual result (khi đã biết) — highlight đúng/sai bằng màu.
- **Rolling accuracy chart**: accuracy 24h/7d/30d theo từng model, vẽ đường theo thời gian.
- **Real-time update**: khi có prediction mới (WebSocket), thêm dòng mới vào table không cần reload.

## Data source
- `GET /api/predictions/history?from=&to=`
- `GET /api/predictions/rolling_accuracy?model_id=&window=`
- WebSocket `/ws/live` (dùng chung hook với Dashboard)

## Checklist
- [ ] Component `PredictionsTable` (virtualized nếu data nhiều, tránh render toàn bộ lịch sử 1 lúc)
- [ ] Component `RollingAccuracyChart`
- [ ] Reuse hook `useLiveSignal()` từ trang 01
