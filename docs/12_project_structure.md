# 12 — Gợi ý cấu trúc repo

```
btc-h1-predictor/
├── config.yaml                     # toàn bộ tham số config (xem 11_design_decisions.md)
├── requirements.txt
├── core_engine/
│   ├── main.py                     # entrypoint: giữ DuckDB connection, khởi động APScheduler
│   ├── connectors/
│   │   ├── okx_client.py
│   │   └── ingest.py                # incremental fetch + watermark
│   ├── datahub/
│   │   ├── schema.py                # init DuckDB tables
│   │   ├── compute_features.py
│   │   └── resample.py              # M1 -> H1 label
│   ├── indicators/
│   │   ├── sma_ema.py
│   │   ├── macd.py
│   │   ├── bollinger.py
│   │   ├── rsi.py
│   │   └── test_indicators.py       # unit test so khớp công thức
│   ├── feature_selector/
│   │   ├── search_space.py
│   │   └── run_hpo.py
│   ├── models/
│   │   ├── model_defs.py            # 10 model + hyperparam search space
│   │   ├── train.py
│   │   └── registry.py              # read/write registry.db
│   ├── evaluation_engine/
│   │   ├── core.py
│   │   ├── metrics.py
│   │   ├── walk_forward.py
│   │   └── cost_model.py
│   ├── predict/
│   │   └── predict_service.py
│   ├── aggregator/
│   │   └── ensemble.py
│   ├── backtest/
│   │   └── run_backtest.py
│   ├── storage/
│   │   ├── duckdb_conn.py           # singleton connection
│   │   ├── sqlite_conn.py           # get_sqlite_conn(path) với WAL+busy_timeout
│   │   └── init_all_storage.py
│   └── scheduler/
│       └── jobs.py                  # đăng ký APScheduler jobs (hourly + weekly)
├── api/
│   ├── main.py                      # FastAPI app (có thể import trực tiếp core_engine nếu chung process)
│   ├── routes/
│   │   ├── dashboard.py
│   │   ├── datahub.py
│   │   ├── feature_selector.py
│   │   ├── models.py
│   │   ├── backtest.py
│   │   ├── predictions.py
│   │   ├── aggregator.py
│   │   └── jobs.py
│   └── websocket.py                 # push live signal
├── webapp/                          # React + Vite frontend
│   ├── src/
│   │   ├── pages/                   # 9 trang, mỗi trang 1 file (xem webapp/*.md)
│   │   ├── components/
│   │   └── api/                     # axios client gọi FastAPI
│   └── vite.config.js
├── data/
│   ├── market_data.duckdb
│   ├── registry.db
│   ├── optuna_studies.db
│   └── pipeline_state.db
└── docs/                            # chính là bộ file .md này
```

## Thứ tự implement đề xuất
1. `storage/` (schema DuckDB + 3 SQLite + WAL config) — nền tảng cho mọi thứ khác.
2. `connectors/` — có data thật để làm việc từ sớm.
3. `indicators/` + `datahub/compute_features.py` — feature tính tay, test kỹ.
4. `evaluation_engine/` — bắt buộc xong trước khi làm Feature Selector/Models (vì cả 2 đều gọi nó).
5. `feature_selector/` (Optuna) — chạy được với 1-2 feature đơn giản trước, mở rộng dần.
6. `models/` — implement từng model 1, bắt đầu với LightGBM (nhanh nhất để có kết quả end-to-end sớm).
7. `predict/` + `aggregator/` — khi đã có ít nhất 2-3 model.
8. `backtest/` — song song với bước 6-7.
9. `api/` + `webapp/` — làm sau khi backend logic chạy ổn qua CLI/script, tránh vừa build UI vừa đổi logic liên tục.
