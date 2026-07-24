# 11 — Design Decisions đã chốt (config.yaml sẽ phản ánh các giá trị này)

## 1. Ngưỡng `epsilon` (lớp "đi ngang")
- Nằm trong search space Optuna (Feature Selector study) — tự tìm giá trị tối ưu qua walk-forward CV.
- Range khởi điểm gợi ý: `0.0005` – `0.003` (0.05% – 0.3%) — điều chỉnh lại sau khi quan sát phân phối % thay đổi thật của BTC H1.

## 2. Số lượng trial Optuna
- Mặc định: `50-100` trial/study (có MedianPruner để cắt sớm trial kém).
- Expose ra config, không hardcode:
```yaml
optuna:
  n_trials_feature_selector: 100
  n_trials_per_model: 50
```

## 3. Ngưỡng promote model mới
```yaml
promotion:
  min_improvement_pct: 0.05      # model mới phải hơn Sharpe production tối thiểu 5%
  warning_band_pct: 0.03         # nếu improvement trong khoảng [5%, 8%) -> promote nhưng gắn cờ "marginal"
```
- Nếu `improvement_pct >= min_improvement_pct` → promote.
- Nếu `improvement_pct < min_improvement_pct + warning_band_pct` (tức sát ngưỡng) → vẫn promote nhưng hiển thị cảnh báo trên UI, không tự động chặn.

## 4. Multiple-testing / overfitting risk — nợ kỹ thuật có chủ đích
- **Chấp nhận rủi ro này ở giai đoạn nghiên cứu ban đầu** (nhiều trial Optuna + nhiều model + nhiều feature combo dễ dẫn tới overfit vào lịch sử backtest).
- **Không** implement deflated Sharpe ratio hay multiple-testing correction ở v5.
- **Ghi nhớ**: cần bổ sung cơ chế này (VD: giữ 1 hold-out period cuối cùng hoàn toàn không đưa vào HPO/backtest, chỉ dùng để đánh giá lần cuối) **trước khi cân nhắc đưa vốn thật vào live**.

## 5. Model cost (spread/fee) trong Evaluation Engine
```yaml
cost_model:
  taker_fee_pct: 0.0005    # theo mức phí OKX hiện hành, cập nhật khi phí đổi
  spread_pct: 0.0002       # ước lượng spread trung bình, có thể stress-test với giá trị cao hơn
```
- Để trong config để test nhiều mức phí khác nhau (VD: mô phỏng fee tier cao hơn, hoặc stress-test spread rộng hơn khi thanh khoản thấp).

## 6. Bài toán: classification 3 lớp
- Nhãn: `up` / `down` / `flat`, dựa trên `pct_change` của close H1 tiếp theo so với `epsilon`.

## 7. Số model active
- **10 model** chạy song song trong Predict Service, tất cả đều tham gia Aggregator.

## 8. Backfill lịch sử ban đầu
```yaml
connectors:
  initial_backfill_days: 90   # điều chỉnh tùy nhu cầu lượng data training ban đầu
  max_retries: 5
```
