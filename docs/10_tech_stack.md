# 10 — Tech Stack (đầy đủ, không Docker, không pandas, không TA-Lib, không dlt)

| Layer | Công cụ | pip package | Ghi chú |
|---|---|---|---|
| Ingestion | Python thuần | `requests` | thay dlt |
| Storage/Compute | DuckDB | `duckdb` | SQL native, vectorized |
| Dataframe phụ trợ | Polars | `polars` | thay pandas, dùng cho indicator + thao tác ngoài SQL |
| Indicator | Module nội bộ `indicators/` | (không cần thư viện ngoài, dùng `polars`) | thay TA-Lib |
| ML — boosting | LightGBM, XGBoost, CatBoost | `lightgbm`, `xgboost`, `catboost` | CPU, wheel sẵn Windows/Mac |
| ML — classic | scikit-learn | `scikit-learn` | RandomForest, ExtraTrees, LogisticRegression, RidgeClassifier, SVM, KNN |
| ML — timeseries | statsmodels | `statsmodels` | SARIMAX |
| HPO | Optuna | `optuna` | TPE + MedianPruner, storage SQLite |
| SQLite concurrency | filelock | `filelock` | pure-Python |
| Scheduler | APScheduler | `apscheduler` | cross-platform, thay cron |
| Backend API | FastAPI | `fastapi`, `uvicorn` | REST + WebSocket |
| Frontend | React + Vite + Tailwind + Framer Motion | (npm, không phải pip) | build tĩnh, FastAPI serve static |
| Charts (FE) | Recharts hoặc visx, lightweight-charts | (npm) | tương thích React |
| Data validation (khuyến nghị thêm) | Pydantic | `pydantic` | validate config.yaml + API schema, đã đi kèm FastAPI |
| Config | PyYAML | `pyyaml` | đọc `config.yaml` |

## requirements.txt (gợi ý khởi điểm)
```
duckdb
polars
lightgbm
xgboost
catboost
scikit-learn
statsmodels
optuna
filelock
apscheduler
fastapi
uvicorn[standard]
pydantic
pyyaml
requests
```

## Node.js (chỉ cần lúc build FE, không cần chạy dev server ở production)
```
npm create vite@latest webapp -- --template react
cd webapp
npm install tailwindcss framer-motion recharts axios
npm run build   # output vào dist/, FastAPI serve static từ đây
```

## Ghi chú cross-platform Windows/Mac
- Toàn bộ package Python trên đều có wheel sẵn cho Windows/Mac (không cần compile từ source) — verify version cụ thể khi setup (`pip install <package> --only-binary=:all:` để chắc chắn không rơi vào build-from-source).
- Không có bất kỳ dependency nào yêu cầu Docker hay Linux-only tooling.
