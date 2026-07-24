# Webapp 09 — Jobs & Logs

## Mục đích
Trạng thái APScheduler, lịch sử `pipeline_state`, log lỗi ingestion/training — nơi debug khi có gì sai.

## UI Elements
- **Job list**: tất cả job đăng ký trong APScheduler (hourly: Connectors→DataHub→Predict→Aggregator; weekly: Feature Selector→Models→Backtest), next run time, last run status.
- **Job history log**: bảng log các lần chạy gần đây, thành công/lỗi, thời gian chạy, error message nếu có.
- **Manual trigger**: nút chạy lại 1 job cụ thể ngay lập tức (hữu ích khi debug hoặc muốn force refresh).
- **Async job poller**: hiển thị trạng thái các job async được trigger từ trang khác (train model, run backtest, run feature selector) — 1 nơi tổng hợp `job_id` đang chạy.

## Data source
- `GET /api/jobs/scheduled` (danh sách job APScheduler)
- `GET /api/jobs/history?limit=100`
- `POST /api/jobs/{job_name}/trigger`
- `GET /api/jobs/async/{job_id}/status` (poll cho các job async từ trang khác)

## Checklist
- [ ] Component `JobListTable`
- [ ] Component `JobHistoryLog`
- [ ] Component `AsyncJobPoller` — poll định kỳ, hiển thị progress nếu backend trả được (%, hoặc chỉ pending/running/done/failed)
- [ ] Backend: log mọi lần chạy job (kể cả tự động lẫn manual trigger) vào 1 bảng chung trong `registry.db` hoặc `pipeline_state.db`
