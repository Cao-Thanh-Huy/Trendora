# 01 — Connectors

## Mục đích
Lấy nến M1 BTC từ OKX, incremental (chỉ lấy nến mới hơn lần cuối), chạy mỗi giờ, ghi vào DuckDB. Không dùng dlt — script Python thuần.

## API
- OKX endpoint: `GET /api/v5/market/history-candles` (hoặc `/market/candles` cho data gần, `/market/history-candles` cho lấy sâu hơn — cần verify giới hạn rate limit & khoảng thời gian trả về khi implement).
- Params: `instId=BTC-USDT`, `bar=1m`, `after`/`before` (dùng để phân trang theo timestamp).

## Watermark (incremental)
- Lưu trong `pipeline_state.db` (SQLite riêng, xem `09_storage_and_concurrency.md`):
```sql
CREATE TABLE pipeline_state (
    source TEXT PRIMARY KEY,   -- 'okx_btc_m1'
    last_ts BIGINT NOT NULL    -- epoch ms của nến cuối cùng đã ingest
);
```
- Flow: đọc `last_ts` → gọi API lấy nến có timestamp > `last_ts` → ghi vào DuckDB → update `last_ts` = timestamp nến mới nhất vừa ghi.
- Lần chạy đầu tiên (chưa có watermark): cần quyết định backfill bao xa (VD: 90 ngày gần nhất) — để trong config `connectors.initial_backfill_days`.

## Ghi vào DuckDB
- Table đích: `raw_ohlcv_m1` (định nghĩa schema ở `02_datahub.md`).
- Dùng DuckDB Python API, connection **chỉ mở trong Core Engine process** (nguyên tắc #7 ở overview) — không mở connection DuckDB riêng trong Connectors nếu Connectors chạy như 1 module con trong cùng process Core Engine (khuyến nghị) thay vì process tách biệt.

## Retry & error handling
- `requests` + retry đơn giản (exponential backoff, tối đa N lần — config `connectors.max_retries`).
- Nếu fail toàn bộ sau retry: ghi log lỗi vào `pipeline_state.db` hoặc log file, **không** làm crash toàn bộ Core Engine — job giờ sau sẽ tự thử lại.
- Không tạo watermark giả / không insert data giả nếu API fail (đúng nguyên tắc "không gendata").

## Checklist implementation
- [ ] Viết `fetch_okx_candles(after_ts) -> list[dict]`
- [ ] Viết `get_watermark()` / `set_watermark(ts)` (SQLite)
- [ ] Viết `ingest_new_candles()` — orchestrate fetch + watermark + insert DuckDB
- [ ] Xử lý trùng lặp (dedupe theo timestamp) khi insert — dùng `INSERT ... ON CONFLICT DO NOTHING` hoặc check trước khi insert
- [ ] Unit test với data mock trả về từ OKX (mock ở tầng HTTP, không mock toàn bộ pipeline)
- [ ] Đăng ký job này vào APScheduler (trigger hourly tại phút :00/:01, xem `09_storage_and_concurrency.md` cho thứ tự chạy trong Core Engine)
