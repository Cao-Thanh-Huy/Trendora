# Webapp 02 — DataHub Explorer

## Mục đích
Xem/query dữ liệu raw + feature, thêm cột thử nghiệm thủ công.

## UI Elements
- **Table viewer**: chọn bảng (`raw_ohlcv_m1` / `features_m1` / `labels_h1`), phân trang, filter theo khoảng thời gian.
- **Add experimental column**: form chọn indicator có sẵn trong module `indicators/` (dropdown) + param (input số) → gọi API tính và lưu vào `features_experimental`.
- **Delete rows / column**: xóa dữ liệu experimental (không cho xóa `raw_ohlcv_m1`/`features_m1` production qua UI — chỉ đọc, tránh phá dữ liệu gốc).

## Data source
- `GET /api/datahub/tables/{table_name}?from=&to=&page=`
- `POST /api/datahub/experimental_column` body `{"indicator": "rsi", "params": {"window": 14}}`
- `DELETE /api/datahub/experimental_column/{feature_name}`

## Checklist
- [ ] Component `TableViewer` (dùng chung logic phân trang cho cả 3 bảng)
- [ ] Form `AddExperimentalColumn` — validate param range theo từng indicator
- [ ] Backend route `datahub.py`: đọc DuckDB `read_only=True`, KHÔNG cho phép DELETE trên bảng production qua route này (chỉ `features_experimental`)
