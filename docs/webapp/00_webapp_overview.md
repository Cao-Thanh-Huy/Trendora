# Webapp 00 — Overview

## Stack
- **Frontend**: React + Vite + Tailwind CSS + Framer Motion, build tĩnh (`npm run build` → `dist/`).
- **Backend**: FastAPI, serve static build của React + REST API + WebSocket cho live signal.
- **Theme**: Light mode duy nhất, không build dark mode.
- **9 trang riêng biệt**, mỗi trang 1 file trong `webapp/src/pages/`, có sidebar navigation chung.

## Kết nối Backend
- FastAPI đọc DuckDB ở `read_only=True`, connection ngắn hạn mỗi request (xem `09_storage_and_concurrency.md`).
- Đọc `registry.db`/`optuna_studies.db`/`pipeline_state.db` qua `sqlite_conn.py` dùng chung (WAL mode, chỉ đọc là chủ yếu nên hiếm khi lock).

## Layout chung
```
┌────────────────────────────────────────────┐
│  Sidebar (9 mục)     │      Main content     │
│  1. Dashboard          │                       │
│  2. DataHub Explorer   │                       │
│  3. Feature Selector   │                       │
│  4. Models             │                       │
│  5. Model Metrics       │                       │
│  6. Backtest            │                       │
│  7. Live Predictions    │                       │
│  8. Aggregator Config   │                       │
│  9. Jobs & Logs         │                       │
└────────────────────────────────────────────┘
```

## API contract pattern (dùng chung cho mọi trang)
- REST: `GET /api/{resource}` trả JSON, dùng cho data không cần real-time.
- WebSocket: `/ws/live` — push `final_signal` mới ngay khi Aggregator tính xong mỗi giờ (dùng cho trang Dashboard + Live Predictions).
- Toàn bộ response theo format chuẩn: `{"data": ..., "meta": {...}}` — dễ FE xử lý đồng nhất.

## Danh sách file trang
| File | Trang |
|---|---|
| `01_dashboard.md` | Dashboard |
| `02_datahub_explorer.md` | DataHub Explorer |
| `03_feature_selector.md` | Feature Selector |
| `04_models.md` | Models |
| `05_model_metrics.md` | Model Metrics / Comparison |
| `06_backtest.md` | Backtest |
| `07_live_predictions.md` | Live Predictions |
| `08_aggregator_config.md` | Aggregator Config |
| `09_jobs_logs.md` | Jobs & Logs |

## Checklist implementation (chung)
- [ ] Setup Vite + Tailwind + Framer Motion project trong `webapp/`
- [ ] Setup FastAPI serve static (`app.mount("/", StaticFiles(directory="webapp/dist", html=True))`)
- [ ] Tạo layout Sidebar + Router (React Router) cho 9 trang
- [ ] Setup axios client với base URL + error handling chung
- [ ] Setup WebSocket client hook (`useLiveSignal()`) dùng lại ở Dashboard + Live Predictions
