# Webapp 01 — Dashboard

## Mục đích
Trang mặc định khi mở app — cho biết ngay: tín hiệu hiện tại là gì, hệ thống có đang chạy khỏe không.

## UI Elements
- **Final signal card**: direction (up/down/flat) hiện tại, confidence, timestamp — nổi bật nhất trên trang, cập nhật real-time qua WebSocket.
- **Price chart**: giá BTC H1 gần đây (candlestick) overlay với các signal quá khứ (mũi tên lên/xuống tại mỗi giờ).
- **Pipeline status widget**: job cuối chạy lúc nào, thành công/lỗi (Connectors, DataHub, Predict, Aggregator) — đèn xanh/đỏ đơn giản.
- **Quick stats**: rolling accuracy 24h/7d của final signal, số model đang active.

## Data source
- `GET /api/dashboard/final_signal` (REST, load lần đầu)
- WebSocket `/ws/live` (cập nhật real-time mỗi giờ)
- `GET /api/jobs/status` (pipeline status)
- `GET /api/predictions/rolling_accuracy?window=24h,7d`

## Checklist
- [ ] Component `FinalSignalCard`
- [ ] Component `PriceChart` (Recharts candlestick hoặc lightweight-charts nếu cần chuyên nghiệp hơn)
- [ ] Component `PipelineStatusWidget`
- [ ] Hook `useLiveSignal()` (WebSocket, dùng chung với trang 07)
