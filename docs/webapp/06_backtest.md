# Webapp 06 — Backtest

## Mục đích
Chạy backtest thủ công trên khoảng thời gian tùy chọn, xem equity curve, drawdown — kiểm tra model/feature set trước khi tin tưởng, độc lập với luồng promote tự động weekly.

## UI Elements
- **Config form**: chọn model (hoặc final ensemble), khoảng thời gian, cost model override (để stress-test fee/spread cao hơn).
- **Equity curve chart**: cumulative return theo thời gian (Plotly/Recharts).
- **Drawdown chart**: MDD visualize theo thời gian.
- **Metrics summary**: toàn bộ output từ Evaluation Engine hiển thị dạng bảng.

## Data source
- `POST /api/backtest/run` body `{"model_id": "...", "from": "...", "to": "...", "cost_override": {...}}` → trả `job_id` (chạy async vì có thể lâu)
- `GET /api/backtest/result/{job_id}` (poll status + kết quả khi xong)

## Checklist
- [ ] Component `BacktestConfigForm`
- [ ] Component `EquityCurveChart`
- [ ] Component `DrawdownChart`
- [ ] Component `MetricsSummaryTable`
- [ ] Backend: chạy backtest job async (background task FastAPI hoặc queue đơn giản trong Core Engine), tránh block request lâu
