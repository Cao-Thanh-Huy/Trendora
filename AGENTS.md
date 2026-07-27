# AGENTS.md — Rule cứng cho dự án BTC H1 Trend Predictor

Áp dụng cho **mọi agent** (Manager lẫn Worker) đụng vào codebase này. Đi kèm bộ tài liệu trong `docs/` (đặc biệt `docs/13_implementation_phases.md` = phase roadmap, `docs/09_storage_and_concurrency.md`, `docs/10_tech_stack.md`, `docs/11_design_decisions.md`). Vi phạm rule nào thì **dừng lại, không tự quyết định bỏ qua**.

**Triết lý xuyên suốt: thà dừng lại hỏi cho chắc, còn hơn code đại chạy mù mờ.** Đây là hệ thống dự định phục vụ trading — nghi ngờ điều gì, thiếu thông tin gì, cứ dừng và hỏi, không tự đoán rồi code tiếp.

---

## 1. Git — commit local để backup, tuyệt đối không push
- **Tuyệt đối không `git push`** lên bất kỳ remote nào, không tạo PR, dưới mọi hình thức. Đẩy code lên remote là đặc quyền riêng của chủ dự án; agent chỉ `git add -A` + `git commit` để lưu cục bộ.
- Chỉ commit khi **1 module trong kiến trúc đã hoàn chỉnh và pass test** — không gom nhiều phần dở dang của nhiều module khác nhau vào chung 1 commit. Module = 1 thư mục trong `core_engine/` (`connectors`, `datahub`, `indicators`, `evaluation_engine`, `feature_selector`, `models`, `predict`, `aggregator`, `backtest`, `storage`) hoặc 1 route/trang trong `api/`, `webapp/`.
- Message bắt buộc **Conventional Commits**, scope theo tên module: `feat(connectors): ...`, `feat(evaluation_engine): ...`, `fix(datahub): ...`, `test(feature_selector): ...`, `feat(webapp-dashboard): ...`.
- Không `git commit --amend`, không rewrite history đã commit — sửa gì thì commit tiếp, giữ lịch sử đầy đủ để rollback đúng điểm khi cần.

## 2. UI/UX bắt buộc dùng Chrome DevTools MCP
- Mọi việc liên quan đến 9 trang webapp (mở web, click, kiểm tra layout, xem WebSocket có bắn data không, chụp state...) **bắt buộc dùng `chrome-devtools-mcp`** để mở trình duyệt thật và thao tác như user thật.
- **Nghiêm cấm dùng `browser_subagent` mặc định** — lỗi trên localhost Windows, không dùng dù chỉ để "thử nhanh".

## 3. Chống bịa kết quả — không báo pass bằng mồm
- Không được báo "đã pass", "đã verify", "chạy ổn" chỉ bằng lời. Mọi khẳng định kiểu này **bắt buộc kèm bằng chứng thật**: output terminal dán nguyên văn, log hệ thống, hoặc screenshot/kết quả từ Chrome DevTools MCP.
- Không có bằng chứng = coi như chưa làm, phải chạy lại và dán kết quả thật.
- Áp dụng cả cho backtest/eval: không được báo "Sharpe = X" nếu không dán output thật từ `evaluation_engine.evaluate()`.

## 4. Không dùng data giả (mock/synthetic)
- Data giả chỉ được phép tồn tại trong `tests/`.
- Ở luồng chạy chính (Connectors ingest OKX, DataHub compute feature, Feature Selector/Models train, Predict, Aggregator) — nếu không kéo được data thật (API OKX lỗi, chưa đủ lịch sử để train...) → **dừng lại và báo lỗi rõ ràng**, tuyệt đối không tự bịa/random candle hay label để chạy cho qua chuyện. Đúng theo nguyên tắc đã chốt ở `01_connectors.md` (retry rồi báo lỗi, không insert data giả).

## 5. Truy cập DB — chỉ qua storage layer đã định nghĩa
- **DuckDB**: chỉ 1 connection sống xuyên suốt trong Core Engine (`storage/duckdb_conn.py`). Không module nào khác tự `duckdb.connect()` lấy connection ghi mới. FastAPI chỉ được mở `read_only=True`, connection ngắn hạn mỗi request — đúng theo `docs/09_storage_and_concurrency.md` mục 1.
- **SQLite** (`registry.db`, `optuna_studies.db`, `pipeline_state.db`): mọi connection đi qua `storage/sqlite_conn.py::get_sqlite_conn(path)` — hàm này **bắt buộc** tự động set `PRAGMA journal_mode=WAL` + `PRAGMA busy_timeout=5000`. Không script/module nào tự mở `sqlite3.connect()` trực tiếp ở nơi khác.
- Ghi vào `registry.db` (bảng `models`, `feature_sets`, `predictions_raw`, `final_signals`, `promotion_log`) chỉ qua các hàm đã định nghĩa: `models/registry.py`, `predict/predict_service.py::save_predictions()`, `aggregator/ensemble.py::save_final_signal()`, `backtest/run_backtest.py::log_promotion_decision()`. Không insert thẳng bằng SQL rời rạc ở chỗ khác.
- Mọi write batch vào `registry.db` phải wrap bằng `FileLock("registry.db.lock", timeout=30)` (đúng theo `docs/09_storage_and_concurrency.md` mục 4) — không tự viết cơ chế lock khác.

## 6. Không tự mở rộng ngoài roadmap
- **Dependency được phép** — đúng danh sách trong `docs/10_tech_stack.md`: `duckdb`, `polars`, `lightgbm`, `xgboost`, `catboost`, `scikit-learn`, `statsmodels`, `optuna`, `filelock`, `apscheduler`, `fastapi`, `uvicorn`, `pydantic`, `pyyaml`, `requests` (pip) + React/Vite/Tailwind/Framer Motion/Recharts (npm). **Cấm tuyệt đối**: `pandas`, `dlt`, `TA-Lib`, `Docker`, `Celery`, `Redis`, hoặc bất kỳ DB nào khác ngoài DuckDB/SQLite. Thấy cần thư viện nào khác → dừng lại, note vào `docs/10_tech_stack.md` trước, không cài rồi giải thích sau.
- Không tự thêm trang webapp ngoài 9 trang đã chốt (`docs/webapp/00-09`), không tự thêm bảng/cột DB ngoài schema trong `docs/02_datahub.md` + `docs/09_storage_and_concurrency.md`.
- **Scheduler/retry runtime của hệ thống dùng APScheduler chạy trong Core Engine** — đây là quyết định kiến trúc đã chốt (`docs/00_overview.md`, `docs/09_storage_and_concurrency.md`), không phải chỗ được tự do sáng tạo. Rule này chỉ cấm agent tự ý **thêm 1 lớp scheduler/monitor khác** chồng lên APScheduler (VD: tự viết cron ngoài, tự thêm hệ thống theo dõi job riêng) — không phải cấm dùng APScheduler.

## 7. Definition of done
- Một phase chỉ tính "xong" khi đúng mục **Definition of done** ghi trong `docs/13_implementation_phases.md` — phải tự mở trình duyệt (qua Chrome DevTools MCP, xem rule 2) kiểm tra thấy kết quả thật, kèm bằng chứng thật (xem rule 3). Không tính là xong nếu chỉ chạy qua terminal/log hoặc chỉ báo miệng.
- Với các phase chưa có UI tương ứng hoàn chỉnh (VD: Phase 0-1 mới có 1-2 trang), chỉ cần verify đúng phần UI đã ghi rõ trong Definition of done của phase đó — không suy luận thêm yêu cầu ngoài mô tả.

## 8. Giao diện
- Chỉ **light mode**, không tự build dark mode.
- Layout: sidebar 9 trang cố định + card KPI cho các chỉ số chính (Dashboard, Model Metrics...) — theo đúng bố cục trong `docs/webapp/00_webapp_overview.md` và từng file `docs/webapp/01-09_*.md`.
- Badge màu cố định theo ngữ nghĩa, dùng nhất quán toàn app:
  - **Xanh** = active / promoted / job thành công / prediction đúng
  - **Đỏ** = retired / rejected / job lỗi / prediction sai
  - **Vàng** = marginal improvement (đúng theo `warning` flag trong `promotion_log`, xem `docs/08_backtest.md`) / job đang chạy / cảnh báo cần chú ý
- Không tự sáng tạo layout, màu, hay theme khác ngoài quy ước trên.

## 9. Secrets
- Mọi API credential (OKX API key/secret nếu endpoint cần auth, và bất kỳ key nào phát sinh sau này) đọc từ biến môi trường qua `.env`, không hardcode trong code.
- `.env`, `data/*.duckdb`, `data/*.db`, `node_modules/`, `__pycache__/`, `webapp/dist/` phải nằm trong `.gitignore` ngay từ Phase 0 — không commit nhầm secret hay file binary nặng.
- Nếu phát sinh nhu cầu thêm secret mới (VD: kênh thông báo) mà chưa có trong roadmap → dừng lại, hỏi trước khi thêm biến env mới.

## 10. Toàn vẹn dữ liệu
- Mọi object ghi vào `registry.db` (model metadata, feature set definition, prediction, final signal, promotion decision) phải qua **Pydantic model tương ứng, `extra="forbid"`**, validate trước khi insert. Sai schema → raise lỗi, không ghi gì cả, không tự "sửa cho qua" để lưu bằng được.
- `selected_feature_set_v{n}.json` do Feature Selector xuất ra phải validate bằng Pydantic schema trước khi DataHub đọc và tính toán — tránh feature định nghĩa sai format âm thầm phá pipeline.
- `raw_ohlcv_m1`: `ts` là `PRIMARY KEY`, insert dùng `ON CONFLICT DO NOTHING` — đây là cơ chế chống trùng dữ liệu giá duy nhất (đúng `docs/02_datahub.md`). Không thêm cơ chế de-dup khác chồng lên.
- Không lookahead: mọi hàm tính feature/label phải có unit test xác nhận không dùng data tương lai (đúng watchpoint đã nêu khi bàn kiến trúc) — thiếu test này thì module đó chưa được coi là "hoàn chỉnh" theo rule 1.

## 11. Khi Agent Mẹ (Manager) spawn Agent Con (Worker)
- Agent Mẹ bắt buộc chép **toàn bộ file `AGENTS.md` này** vào context của Agent Con trước khi giao việc. Không chép đủ = Agent Con code ngoài tầm kiểm soát.
- Cũng nên chép kèm file `.md` tương ứng trong `docs/` cho đúng module Agent Con đang làm (VD: giao việc `feature_selector` thì kèm `docs/03_feature_selector_hpo.md`).
- Ngoại lệ: nếu plan đã được chủ dự án approve trước, Agent Con được lệnh làm thẳng, không cần dừng chờ approve từng bước nữa (nhưng vẫn phải tuân toàn bộ rule 1–10 ở trên).

## 12. 🔴 Kiểm thử UI/UX và Tính giải thích (Explainability) trước khi Commit — GATE BẮT BUỘC, TUYỆT ĐỐI KHÔNG BỎ QUA

> **Đây là rule bị nhấn mạnh riêng, không phải checklist "nên làm".** Bất kỳ commit nào đụng tới `webapp/` hoặc `api/routes/` mà **không** đi kèm bằng chứng đã làm đủ rule này thì coi như **CHƯA XONG**, phải quay lại làm lại — không có ngoại lệ vì "gấp", "để sau", hay "chắc chạy được rồi". Rule 1 (chỉ commit khi module hoàn chỉnh) và Rule 3 (chống bịa kết quả) đều **phụ thuộc vào rule này** khi module là UI: không tự ý coi 1 trang webapp là "hoàn chỉnh" nếu chưa qua đủ 2 bước dưới đây.

**Bắt buộc làm đủ 2 bước sau, theo đúng thứ tự, mỗi khi đụng vào bất kỳ trang nào trong 9 trang webapp — kể cả sửa nhỏ, kể cả "chỉ đổi màu 1 cái badge":**

### Bước 1 — Kiểm tra tương tác thực tế (không được skip, không được đoán)
- Mở webapp thật qua `chrome-devtools-mcp` (đúng Rule 2, không dùng `browser_subagent`).
- Vọc thử như user thật: chuyển qua lại giữa các trang, để WebSocket chạy tối thiểu vài phút xem console có lỗi không, F5 reload xem data có mất/duplicate không, resize/scroll thử layout.
- Soi kỹ console log — memory leak do `setInterval`/`useEffect` thiếu cleanup, lỗi trùng `key` trong list React, request API gọi lặp vô hạn, đều là lỗi ngầm hay gặp và **chỉ lộ ra khi vọc tay**, không lộ ra khi chỉ đọc code.
- Bằng chứng bắt buộc kèm theo (đúng Rule 3): screenshot hoặc log console thật từ Chrome DevTools MCP. Không có bằng chứng = coi như chưa kiểm tra.

### Bước 2 — Không render Raw JSON (Explainability)
- Mọi giao diện phải "đẹp mắt, dễ hiểu, dễ dùng" — người dùng thường (không biết code) cũng phải hiểu được ý nghĩa, không phải đoán field JSON là gì.
- Cấm tuyệt đối ném raw JSON thẳng ra màn hình. Các điểm nóng cụ thể trong dự án này, **luôn luôn kiểm tra lại 4 chỗ này mỗi lần commit UI**:
  - Trang **Feature Selector**: `selected_feature_set.json` → hiển thị bảng (tên feature + param), không dump raw JSON.
  - Trang **Model Metrics**: `contributing_models_json`, `weights_used_json` → bóc tách thành danh sách model + % đóng góp, không hiện raw string.
  - Trang **Live Predictions**: mọi prediction phải kèm diễn giải ngắn (VD: "RSI quá bán + EMA cắt lên → dự đoán TĂNG"), không chỉ hiện số confidence trần trụi.
  - Trang **Jobs & Logs**: raw stacktrace có thể hiện (để debug) nhưng bắt buộc có tóm tắt 1 dòng dễ hiểu ở trên cùng.

### Chốt trước khi báo cáo "xong"
- Tự hỏi lại: *"Nếu người không biết code mở trang này lên, họ có hiểu ngay không?"* — trả lời "không chắc" thì chưa được tính là xong.
- Báo cáo hoàn thành phase/task phải **đính kèm bằng chứng của cả Bước 1 và Bước 2**, không chỉ nói "đã làm UI, đã test xong" bằng lời (vi phạm Rule 3 nếu làm vậy).
- Vi phạm rule 12 (bỏ qua bước 1 hoặc 2, hoặc báo xong mà không có bằng chứng) → **dừng ngay, quay lại làm đúng thứ tự**, không được tiếp tục sang task/phase kế tiếp.

## 13. Khởi chạy Backend/Dev Server trên Windows
- **Tuyệt đối không dùng cờ `--reload`** khi chạy `uvicorn` (hay bất kỳ tool hot-reload nào) qua terminal ngầm của Agent trên Windows — cơ chế này phát `CTRL_C_EVENT` cho toàn Process Group, dễ làm crash session Agent.
- Chạy chuẩn: `uvicorn api.main:app` (không `--reload`) khi Agent tự khởi chạy để test. Nếu cần hot-reload để dev, chủ dự án tự chạy ở cửa sổ CMD/PowerShell riêng, ngoài phạm vi Agent.

## 14. Ngôn ngữ giao tiếp
- **Bắt buộc luôn sử dụng Tiếng Việt** trong mọi giao tiếp, thảo luận, giải thích, và khi đặt câu hỏi với người dùng.
- Trừ khi phải trích dẫn code, log lỗi, hoặc các keyword chuyên ngành không thể dịch, toàn bộ nội dung trò chuyện phải bằng Tiếng Việt.

---

## Bảng tham chiếu nhanh (map rule → file trong `docs/`)

| Rule | File liên quan |
|---|---|
| Rule 5 (DB access) | `docs/09_storage_and_concurrency.md` |
| Rule 6 (dependency, scope) | `docs/10_tech_stack.md`, `docs/02_datahub.md` |
| Rule 7 (definition of done) | `docs/13_implementation_phases.md` |
| Rule 8 (UI) | `docs/webapp/00_webapp_overview.md` + `01-09_*.md` |
| Rule 10 (data integrity) | `docs/02_datahub.md`, `docs/05_evaluation_engine.md` |

Có gì mâu thuẫn giữa `AGENTS.md` và `docs/` — **dừng lại, hỏi chủ dự án**, không tự chọn bên nào đúng.
