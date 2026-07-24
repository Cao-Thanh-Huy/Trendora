# 08 — Backtest & Promotion Logic

## Mục đích
Không phải logic riêng biệt — là cách gọi **Evaluation Engine trên toàn bộ lịch sử** (walk-forward) để quyết định có promote model/feature set mới vào production hay không.

## Flow
```python
def run_backtest_and_promote(new_model, current_active_model, features_df, labels):
    new_metrics = evaluate(new_model.predict(features_df), labels, prices=..., cost_config=cost_cfg)
    current_metrics = evaluate(current_active_model.predict(features_df), labels, prices=..., cost_config=cost_cfg)

    improvement_pct = (new_metrics["sharpe"] - current_metrics["sharpe"]) / abs(current_metrics["sharpe"])

    min_improvement = config["promotion"]["min_improvement_pct"]
    warning_band = config["promotion"]["warning_band_pct"]

    if improvement_pct >= min_improvement:
        status = "promoted"
        warning = improvement_pct < (min_improvement + warning_band)
    else:
        status = "rejected"
        warning = False

    registry.log_promotion_decision(new_model.id, status, improvement_pct, warning)
    if status == "promoted":
        registry.set_active(new_model.id)
        registry.set_retired(current_active_model.id)
    return {"status": status, "improvement_pct": improvement_pct, "warning": warning}
```

## Promotion policy (đã chốt — xem `11_design_decisions.md`)
- `promotion.min_improvement_pct`: model mới phải hơn model production tối thiểu X% Sharpe (config).
- `promotion.warning_band_pct`: nếu vượt ngưỡng nhưng chỉ sát margin → vẫn promote, nhưng gắn cờ "marginal improvement" hiển thị trên UI (trang Model Metrics / Jobs & Logs), không chặn tự động.

## Chạy trên UI (trang Backtest, xem `webapp/06_backtest.md`)
- Cho phép chạy backtest thủ công trên khoảng thời gian tùy chọn (không chỉ dùng để promote tự động) — hữu ích để user tự kiểm tra model/feature set trước khi tin tưởng.
- Trả về: equity curve, drawdown series, toàn bộ metrics từ Evaluation Engine — để FE vẽ chart.

## Checklist implementation
- [ ] Viết `run_backtest_and_promote()` cho luồng tự động weekly
- [ ] Viết `run_backtest_manual(model_id, date_range) -> dict` cho luồng UI trigger thủ công (không tự promote)
- [ ] Bảng log quyết định promote (thêm vào `registry.db` nếu chưa có: `promotion_log(model_id, decision, improvement_pct, warning, timestamp)`)
- [ ] Đảm bảo dùng `filelock` khi ghi `registry.db` nếu trùng thời điểm với job hourly (`09_storage_and_concurrency.md`)
