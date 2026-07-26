# 13 — Implementation Phases (vertical slice: BE + FE song song mỗi phase)

Nguyên tắc: mỗi phase là 1 lát cắt dọc hoàn chỉnh (data → compute → API → UI). Xong phase nào, mở FE thấy kết quả phase đó ngay — không dồn hết BE rồi mới làm FE.

---

## Phase 0 — Skeleton & Wiring (mục tiêu: chứng minh BE-FE nối được nhau)
**BE**: `storage/` (init DuckDB + 3 SQLite + WAL), FastAPI app rỗng với 1 route `/api/ping`.
**FE**: Vite+React+Tailwind skeleton, sidebar 9 trang (chỉ có placeholder), gọi `/api/ping` hiển thị "connected".
**Definition of done**: mở browser, thấy sidebar 9 trang, 1 trang gọi API thành công.
**Phụ thuộc**: không.

---

## Phase 1 — Raw Data Ingestion (thấy data BTC thật lần đầu)
**BE**: `connectors/` (OKX client + incremental watermark), ghi `raw_ohlcv_m1`. APScheduler job hourly.
**FE**: trang **DataHub Explorer** (chỉ phần xem `raw_ohlcv_m1`) + trang **Jobs & Logs** (xem job Connectors chạy, thành công/lỗi).
**Definition of done**: bấm "trigger job" trên UI → thấy nến M1 mới đổ vào table trên DataHub Explorer.
**Phụ thuộc**: Phase 0.

---

## Phase 2 — Feature Engineering (bootstrap set, chưa HPO)
**BE**: `indicators/` (RSI/EMA/MACD/BB viết bằng Polars + unit test no-lookahead), `datahub/compute_features.py` với **1 feature set tạm cố định** (VD: RSI14 + EMA(5,20) — tạm thời để có pipeline chạy được, sẽ bị thay bởi Feature Selector ở Phase 4, không phải hardcode vĩnh viễn).
**FE**: DataHub Explorer mở rộng xem `features_m1`, form "Add experimental column".
**Definition of done**: thấy cột RSI/EMA tự động xuất hiện trong `features_m1` mỗi khi có nến mới.
**Phụ thuộc**: Phase 1.

---

## Phase 3 — End-to-end loop với 1 model (LightGBM) — MILESTONE quan trọng nhất
**BE**: `evaluation_engine/` (bản đủ dùng: metrics + walk-forward, chưa cần cost model chi tiết), `models/` chỉ 1 model LightGBM (không HPO, dùng default params tạm), `predict/predict_service.py` (chạy 1 model), `registry.db` schema.
**FE**: trang **Models** (hiện 1 model), trang **Live Predictions** (hiện prediction của model đó theo từng giờ), **Dashboard** (hiện signal — tạm dùng thẳng output của model này làm "final signal", chưa có Aggregator).
**Definition of done**: pipeline chạy full vòng mỗi giờ — ingest → feature → predict → thấy tín hiệu trên Dashboard, tự cập nhật.
**Phụ thuộc**: Phase 2. Đây là điểm nên ăn mừng — từ đây các phase sau chỉ là mở rộng/tối ưu trên 1 khung đã chạy được.

---

## Phase 4 — Feature Selector + HPO (thay bootstrap set bằng optimize thật)
**BE**: `feature_selector/` (Optuna search space + objective dùng Evaluation Engine từ Phase 3), output `selected_feature_set_v{n}.json`, DataHub đổi sang đọc file này thay vì set cố định.
**FE**: trang **Feature Selector** (progress study, best set, version history).
**Definition of done**: chạy Feature Selector từ UI → thấy feature set mới, DataHub tự backfill lại theo set mới, model ở Phase 3 vẫn chạy bình thường trên feature mới.
**Phụ thuộc**: Phase 3 (cần Evaluation Engine).

---

## Phase 5 — Mở rộng 10 model + HPO riêng từng model
**BE**: implement 9 model còn lại (`XGBoost, CatBoost, RandomForest, ExtraTrees, LogisticRegression, RidgeClassifier, SVM, KNN, SARIMAX`), Optuna study riêng từng model.
**FE**: trang **Models** đầy đủ 10 card, trang **Model Metrics/Comparison**.
**Definition of done**: 10 model cùng predict mỗi giờ, thấy so sánh metric trên Model Metrics.
**Phụ thuộc**: Phase 4.

---

## Phase 6 — Aggregator (Ensemble thật, thay vì dùng tạm 1 model)
**BE**: `aggregator/ensemble.py` (weighted voting theo rolling performance).
**FE**: trang **Aggregator Config**, Dashboard đổi sang hiện `final_signal` thật từ Aggregator thay vì output thô của 1 model.
**Definition of done**: Dashboard hiện tín hiệu tổng hợp từ 10 model, có trọng số hiển thị ở Aggregator Config.
**Phụ thuộc**: Phase 5.

---

## Phase 7 — Backtest + Promotion (tự động hóa retrain weekly)
**BE**: `backtest/run_backtest.py`, promotion logic (`min_improvement_pct`/`warning_band_pct`), job weekly orchestrate Feature Selector → Models → Backtest → Promote.
**FE**: trang **Backtest** (chạy thủ công, xem equity curve/drawdown), Model Metrics thêm **Promotion log**.
**Definition of done**: chạy backtest thủ công thấy chart; job weekly tự chạy và log quyết định promote/reject.
**Phụ thuộc**: Phase 6.

---

## Phase 8 — Polish & Hardening
- Rolling accuracy đầy đủ trên Live Predictions (24h/7d/30d).
- Jobs & Logs hoàn thiện (async job poller cho mọi job trigger từ UI).
- Cost model tinh chỉnh (fee/spread thật từ OKX).
- Error handling toàn diện (model lỗi không crash pipeline, retry logic).
- Review lại watchpoint: no-lookahead test, class imbalance (confusion matrix trong Evaluation Engine).
**Phụ thuộc**: Phase 7.

## Phase 9 — Paper Trading Core & Backtest Realism (Mô phỏng & Đặt lệnh ảo)
- Tích hợp logic Slippage & Latency vào Engine Backtest hiện hành để mô phỏng thực tế.
- Xây dựng module `trading_engine/` kết nối tới OKX Paper Trading API.
- Áp dụng logic quản lý vốn tĩnh: Cố định 1% Balance cho mỗi lệnh.
- **FE**: Trang Jobs & Logs được bổ sung tab "Order Logs" để theo dõi lịch sử đặt lệnh nháp.
**Phụ thuộc**: Phase 8.

---

## Phase 10 — H1 Execution Logic (Chiến thuật Đóng/Mở lệnh H1)
- Cài đặt kịch bản: Ngay khi chốt nến H1 hiện tại và có kết quả predict (Final Signal) cho H1 tiếp theo -> Kích hoạt lệnh bằng Market Order.
- Cài đặt Time-based Exit: Lệnh bắt buộc phải được đóng ngay thời điểm kết thúc cây nến H1 đó.
- **FE**: Dashboard hiện thêm trạng thái vị thế (Current Position) và đồng hồ đếm ngược chốt lệnh.
**Phụ thuộc**: Phase 9.

---

## Phase 11 — Scenario Builder UI (Giao diện Cấu hình Kịch bản)
- **FE**: Tạo trang mới `ScenarioBuilder` cho phép tuỳ chỉnh: Mức rủi ro (% vốn), độ trễ (ms), độ trượt giá ước tính.
- **BE**: Lưu trữ các Trading Scenarios vào `registry.db`. `trading_engine` và `run_backtest` đọc cấu hình từ giao diện thay vì fix cứng.
**Phụ thuộc**: Phase 10.

---

## Phase 12 — Live Execution (Thực Chiến Tiền Thật)
- **BE**: Thêm cờ chuyển đổi giữa endpoint Testnet và Mainnet của OKX.
- **FE**: Có cảnh báo (Vàng/Đỏ) khi chuyển mode sang Live Trading, yêu cầu gõ xác nhận trước khi bật.
**Phụ thuộc**: Phase 11.

---

## Tóm tắt phụ thuộc (không thể đảo thứ tự)
```
Phase 0 → 1 → 2 → 3 (evaluation engine + 1 model, milestone) → 4 (HPO feature)
        → 5 (10 model) → 6 (aggregator) → 7 (backtest/promote) → 8 (polish)
        → 9 (paper trade/slippage) → 10 (H1 execution) → 11 (scenario UI) → 12 (live execution)
```
Mỗi phase đều có FE tương ứng đi kèm — không có phase nào "chỉ BE" quá 1 tuần làm việc mà không thấy gì trên UI.
