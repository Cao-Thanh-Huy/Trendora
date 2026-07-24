# 00 — Overview & Nguyên tắc thiết kế (v5)

## Bối cảnh
Dự án độc lập: hệ thống dự đoán xu hướng (classification) của cây nến **H1 BTC tiếp theo**, dựa trên chuỗi nến **M1** lấy từ OKX. Ưu tiên nhẹ, gọn, chạy trực tiếp Windows/Mac, không Docker.

## Nguyên tắc thiết kế (bắt buộc tuân thủ khi code)
1. **Không dùng pandas** — dùng DuckDB SQL (vectorized, native) + Polars khi cần thao tác ngoài SQL.
2. **Không dùng TA-Lib** (tránh C-extension khó cài Windows) — indicator viết tay bằng Polars (`ewm_mean`, `rolling_mean`, `rolling_std`...), có unit test so khớp công thức chuẩn 1 lần lúc viết.
3. **Không dùng dlt** — incremental ingestion đơn giản, tự viết watermark-based fetch.
4. **Một Evaluation Engine duy nhất** — feature selection, model selection, backtest, live monitoring đều gọi chung 1 hàm `evaluate()`, không viết logic đánh giá riêng lẻ ở bất kỳ đâu khác.
5. **Không hardcode tham số** — mọi window size, hyperparameter, threshold đều qua Optuna HPO hoặc nằm trong `config.yaml`, không cố định trong code.
6. **Không gendata giả** — mọi test/backtest chạy trên data thật đã ingest từ OKX.
7. **DuckDB single-writer discipline** — chỉ 1 process ("Core Engine") được ghi vào file DuckDB; mọi thứ khác (FastAPI) chỉ đọc ở `read_only=True`, mở/đóng connection ngắn hạn. Xem chi tiết `09_storage_and_concurrency.md`.
8. Bài toán: **classification 3 lớp** (tăng / giảm / đi ngang), ngưỡng `epsilon` phân biệt "đi ngang" nằm trong search space Optuna hoặc config — không hardcode.

## Kiến trúc tổng thể

```
                     ┌─────────────┐
                     │  Connectors │  script Python thuần + watermark (SQLite)
                     │  (OKX M1)   │  incremental tự viết
                     └──────┬──────┘
                            │ raw M1 mới
                            ▼
                     ┌─────────────┐        selected feature set (json)
                     │  DataHub    │ ◀───────────────────────────────────┐
                     │  (DuckDB SQL│  chỉ tính đúng combo + param đã       │
                     │  + Polars   │  chọn qua HPO, khi có data mới        │
                     │  indicators)│                                       │
                     └──────┬──────┘                                      │
                            │ feature table mới nhất                      │
                            ▼                                             │
                     ┌─────────────┐                              ┌───────────────┐
                     │   Predict   │ ◀─── 10 active models ─────  │    Models     │
                     │   Service   │                              │ (train, HPO   │
                     │ (trigger tại│                              │  qua Optuna)  │
                     │  H1 close)  │                              └───────┬───────┘
                     └──────┬──────┘                                      │
                            │ 10 predictions                              │
                            ▼                                             │
                     ┌─────────────┐                                      │
                     │ Aggregator  │                                      │
                     │ (Ensemble)  │                                      │
                     └──────┬──────┘                                      │
                            │ final signal                                │
                            ▼                                             │
                     ┌─────────────────────────────────────────────────────────┐
                     │              EVALUATION ENGINE (shared module)           │
                     │  Metrics: accuracy, precision/recall/F1, AUC, hit-rate,  │
                     │  Sharpe, Sortino, Calmar, MDD, profit factor, win-rate,  │
                     │  + net-of-cost return (transaction cost/slippage)        │
                     └───────────────────────┬───────────────────────────────┘
                                              │ objective function
                     ┌────────────────────────┴───────────────────────┐
                     │         Feature Selector + HPO (Optuna)          │
                     │  storage: optuna_studies.db                      │
                     └───────────────────────────────────────────────┘

        ┌──────────────────────────┐        ┌──────────────────────────────────┐
        │   Backend API (FastAPI)  │◀──────▶│   Frontend (React + Vite +       │
        │   REST + WebSocket       │  JSON/  │   Tailwind + Framer Motion)      │
        │   đọc DuckDB (read_only) │  WS     │   9 trang riêng biệt              │
        └──────────────────────────┘        └──────────────────────────────────┘
```

Toàn bộ Connectors → DataHub → Predict → Aggregator → Backtest chạy trong **1 process nền duy nhất ("Core Engine")** để tránh xung đột ghi DuckDB — xem `09_storage_and_concurrency.md`.

## Timing / Trigger flow

```
Mỗi giờ, tại phút :00 (H1 candle vừa đóng):
  1. Connectors fetch M1 mới (incremental, watermark-based)
  2. DataHub tính feature mới theo selected_feature_set.json hiện hành
  3. DataHub tính label H1 mới, so khớp prediction giờ trước → chấm điểm live
  4. Predict Service chạy 10 model active
  5. Aggregator tổng hợp → final_signal cho cây H1 tiếp theo

Định kỳ (weekly, có filelock riêng để không chồng job hourly):
  1. Feature Selector: Optuna search → best_feature_set mới
  2. Models: Optuna HPO cho từng model trên feature set mới
  3. Backtest: walk-forward so sánh model mới vs production (net-of-cost)
  4. Promote nếu vượt threshold (config)
```

## Danh mục tài liệu (đọc theo thứ tự khi bắt đầu code)
| File | Nội dung |
|---|---|
| `01_connectors.md` | Ingestion OKX, watermark |
| `02_datahub.md` | DuckDB schema, indicator module |
| `03_feature_selector_hpo.md` | Optuna search space cho feature |
| `04_models.md` | 10 model, HPO per model |
| `05_evaluation_engine.md` | Module đánh giá dùng chung |
| `06_predict_service.md` | Predict trigger & flow |
| `07_aggregator.md` | Ensemble logic |
| `08_backtest.md` | Walk-forward, promote logic |
| `09_storage_and_concurrency.md` | 3 SQLite file, DuckDB single-writer, Core Engine |
| `10_tech_stack.md` | Toàn bộ dependency, không Docker |
| `11_design_decisions.md` | Config đã chốt (epsilon, n_trials, threshold...) |
| `12_project_structure.md` | Gợi ý cấu trúc repo |
| `webapp/00_webapp_overview.md` + `webapp/01-09_*.md` | Frontend, mỗi trang 1 file |
