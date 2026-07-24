# 05 — Evaluation Engine (module dùng chung)

## Mục đích
**Điểm mấu chốt của toàn hệ thống**: mọi nơi cần chấm điểm (Feature Selector, Models, Backtest, Live monitoring, Aggregator rolling-weight) đều gọi **cùng 1 hàm** — không viết logic đánh giá riêng lẻ ở bất kỳ đâu.

## Vị trí trong repo
```
evaluation_engine/
    __init__.py
    core.py          # hàm evaluate() chính
    metrics.py        # từng metric riêng lẻ
    walk_forward.py   # logic split walk-forward CV
    cost_model.py      # transaction cost/slippage
```

## API chính
```python
def evaluate(
    predictions: np.ndarray,        # class dự đoán (0/1/2) hoặc probability
    actuals: np.ndarray,            # class thật
    prices: pl.DataFrame,           # để tính Sharpe/MDD dựa trên simulated PnL
    method: str = "walk_forward",   # luôn cùng 1 phương pháp, không đổi tùy nơi gọi
    cost_config: dict | None = None # spread/fee, lấy từ config nếu None
) -> dict:
    """
    Trả về dict đầy đủ metrics, dùng chung format ở mọi nơi gọi.
    """
```

## Walk-forward CV (chuẩn chung, không random split)
- Chia lịch sử thành các fold tuần tự: train trên [t0, t1), validate trên [t1, t2), rồi train trên [t0, t2), validate trên [t2, t3)... (expanding window) — **không** shuffle, tránh leak tương lai vào quá khứ.
- Số fold và độ dài mỗi fold để trong config (`evaluation.walk_forward.n_folds`, `evaluation.walk_forward.min_train_size`).

## Metrics hỗ trợ
| Nhóm | Metric |
|---|---|
| Classification | Accuracy, Precision, Recall, F1 (macro, vì 3 lớp), AUC-ROC (one-vs-rest), Log-loss |
| Trading performance | Sharpe Ratio, Sortino Ratio, Calmar Ratio, Max Drawdown (MDD), Profit Factor, Win Rate, Cumulative Return |
| Cost-adjusted | Net return sau transaction cost/slippage |

## Cost model
```python
def apply_cost(pnl_series: pl.Series, cost_config: dict) -> pl.Series:
    # cost_config: {"taker_fee_pct": 0.0005, "spread_pct": 0.0002}
    round_trip_cost = cost_config["taker_fee_pct"]*2 + cost_config["spread_pct"]
    return pnl_series - round_trip_cost  # trừ mỗi lần có tín hiệu đổi hướng (trade mới)
```
Giá trị mặc định `taker_fee_pct`/`spread_pct` lấy theo mức phí thực tế hiện hành của OKX — để trong config, không hardcode trong code (xem `11_design_decisions.md`).

## Simulate PnL từ classification signal (để tính Sharpe/MDD)
- Mỗi prediction "up" → giả lập long 1 đơn vị từ close H1 hiện tại đến close H1 tiếp theo; "down" → short; "flat" → không vào lệnh.
- PnL series này là input cho các metric trading performance — logic simulate này **cũng nằm trong Evaluation Engine**, không viết lại ở Backtest hay nơi khác.

## Checklist implementation
- [ ] Viết `metrics.py`: từng hàm metric riêng (đơn giản, có unit test với giá trị biết trước)
- [ ] Viết `walk_forward.py`: hàm generator trả về các (train_idx, val_idx) fold
- [ ] Viết `cost_model.py`: `apply_cost()`, đọc default từ config
- [ ] Viết `simulate_pnl(predictions, prices) -> pl.Series`
- [ ] Viết `evaluate()` tổng hợp toàn bộ, output dict chuẩn dùng chung
- [ ] Unit test toàn diện — vì đây là module quan trọng nhất, lỗi ở đây ảnh hưởng toàn hệ thống
