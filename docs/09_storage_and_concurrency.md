# 09 — Storage Layer & Concurrency (quan trọng — đọc kỹ trước khi code bất kỳ phần I/O nào)

## 1. DuckDB — single-writer discipline (bắt buộc)
DuckDB **không** cho nhiều process mở cùng 1 file để ghi đồng thời — process khác cố mở cùng lúc (kể cả để đọc trong khi có writer) dễ lỗi `Conflicting lock on file`.

### Giải pháp: Core Engine pattern
- **1 process nền duy nhất ("Core Engine")** giữ connection DuckDB (`market_data.duckdb`) xuyên suốt vòng đời chạy. Core Engine chứa: Connectors, DataHub, Feature Selector/HPO, Models training, Predict Service, Aggregator, Backtest — tất cả chạy như module con trong cùng process, orchestrate bởi APScheduler nội bộ.
- **FastAPI backend KHÔNG mở connection ghi riêng.** Hai lựa chọn:
  - (a) Nếu FastAPI chạy trong cùng process với Core Engine (khuyến nghị cho v5 — đơn giản nhất): gọi trực tiếp hàm Python nội bộ, share cùng connection object hoặc mở thêm connection `read_only=True` khi cần (DuckDB cho phép nhiều reader read-only đồng thời miễn không ai đang giữ file ở chế độ ghi tại đúng thời điểm đó).
  - (b) Nếu tách process (VD: muốn restart FE độc lập không ảnh hưởng job nền): FastAPI mở DuckDB ở `read_only=True`, connection ngắn hạn (mở → query → đóng ngay trong mỗi request), **không giữ connection lâu dài**.
- Khuyến nghị v5: **chạy chung 1 process** (FastAPI + APScheduler cùng 1 Python app, dùng `asyncio` hoặc chạy APScheduler ở background thread) — đơn giản nhất, đúng tinh thần "nhẹ gọn", tránh hẳn vấn đề multi-process lock.

```python
# Core Engine process (main.py)
import duckdb
conn = duckdb.connect("market_data.duckdb")  # giữ xuyên suốt, mọi write đi qua đây

# Nếu FastAPI tách route riêng trong cùng process, vẫn dùng chung `conn` này
# (không mở connection thứ 2 tới cùng file)
```

## 2. SQLite — tách 3 file theo write-pattern
Thay vì 1 file SQLite dùng chung, tách theo tần suất/kiểu ghi để giảm khóa lẫn nhau:

| File | Chứa | Ghi bởi | Tần suất |
|---|---|---|---|
| `registry.db` | `models`, `feature_sets`, `predictions_raw`, `final_signals`, `promotion_log` | Predict Service, Aggregator, promote job | hourly (ít) |
| `optuna_studies.db` | Optuna trial history (Feature Selector + 10 model) | Weekly HPO job | dồn cục theo cửa sổ weekly |
| `pipeline_state.db` | watermark Connectors | Connectors | hourly (rất ít) |

## 3. Cấu hình bắt buộc trên mọi connection SQLite
```python
conn.execute("PRAGMA journal_mode=WAL;")
conn.execute("PRAGMA busy_timeout=5000;")  # tự retry 5s thay vì lỗi ngay khi có writer khác
```
- WAL cho phép nhiều reader + 1 writer không chặn nhau.
- `busy_timeout` khiến SQLite tự chờ/retry khi có writer khác đang giữ lock.

## 4. FileLock cho trường hợp hiếm còn lại
Trường hợp job hourly (promote) trùng lúc job weekly (backtest) cùng ghi `registry.db`:
```python
from filelock import FileLock
with FileLock("registry.db.lock", timeout=30):
    ...  # toàn bộ write batch vào registry.db
```
`filelock` pure-Python, cross-platform Windows/Mac, không cần server riêng.

## 5. Optuna concurrency
Optuna's SQLAlchemy storage backend tự xử lý concurrent trial writes khá tốt ở mức parallelism vừa phải trong dự án này — không cần build thêm gì riêng cho phần này.

## 6. Nếu sau này cần hàng đợi bền hơn
Cân nhắc `persist-queue` (pure Python, SQLite-backed) thay vì tự viết — nhưng ở quy mô hiện tại (1 user, cadence hourly/weekly), WAL + busy_timeout + filelock là đủ.

## Checklist implementation
- [ ] Setup Core Engine process (`main.py`) — giữ 1 DuckDB connection xuyên suốt
- [ ] Setup 3 file SQLite riêng, apply WAL + busy_timeout ngay khi khởi tạo connection ở mọi nơi (viết 1 hàm `get_sqlite_conn(path)` dùng chung, không tự mở connection rải rác)
- [ ] Wrap mọi write batch vào `registry.db` bằng `FileLock`
- [ ] Quyết định FastAPI chạy chung process hay tách riêng (khuyến nghị: chung, xem mục 1) — ghi rõ trong `10_tech_stack.md` / README khi bắt đầu code
- [ ] Viết `init_all_storage.py` — script khởi tạo toàn bộ schema (DuckDB tables + 3 SQLite files) chạy 1 lần khi setup project
