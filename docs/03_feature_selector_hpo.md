# 03 — Feature Selector + HPO (Optuna)

## Mục đích
Sinh feature candidate từ OHLCV M1 gốc (qua module `indicators/`) + sinh nhiều tổ hợp → đánh giá qua Evaluation Engine (walk-forward) → chọn tổ hợp + tham số tốt nhất. Output là input trực tiếp cho DataHub (biết tính cột gì) và Models (biết train trên cột nào).

## Search space (Optuna)
Mỗi feature candidate có 1 flag bật/tắt + tham số riêng:

```python
def objective(trial: optuna.Trial) -> float:
    use_rsi = trial.suggest_categorical("use_rsi", [True, False])
    rsi_window = trial.suggest_int("rsi_window", 7, 30) if use_rsi else None

    use_ema_cross = trial.suggest_categorical("use_ema_cross", [True, False])
    ema_fast = trial.suggest_int("ema_fast", 3, 20) if use_ema_cross else None
    ema_slow = trial.suggest_int("ema_slow", 21, 100) if use_ema_cross else None

    use_macd = trial.suggest_categorical("use_macd", [True, False])
    use_bb = trial.suggest_categorical("use_bb", [True, False])
    bb_window = trial.suggest_int("bb_window", 10, 50) if use_bb else None
    bb_k = trial.suggest_float("bb_k", 1.5, 3.0) if use_bb else None

    epsilon = trial.suggest_float("epsilon", 0.0005, 0.003)  # ngưỡng "flat" cho label

    feature_set = build_feature_set(locals())  # map các suggest ở trên -> list feature def
    features_df, labels = compute_features_and_labels(feature_set, epsilon)

    # proxy model: LightGBM mặc định, nhanh, không tune riêng ở bước này
    metric = evaluate_with_proxy_model(features_df, labels, model="lightgbm_default")
    return metric["sharpe"]   # hoặc metric["f1_macro"], config được
```

## Lưu ý quan trọng — proxy model bias (đã ghi nhận, chưa giải quyết triệt để ở v5)
Feature set được chọn qua proxy LightGBM sẽ áp dụng chung cho cả model linear/SVM/KNN ở bước Models — các model này nhạy với scale/đa cộng tuyến khác hẳn tree-based, nên feature set "tốt cho LightGBM" chưa chắc tối ưu cho chúng. Xử lý theo 2 giai đoạn:
- **Giai đoạn 1 (v5, chấp nhận trade-off)**: dùng chung 1 feature set cho toàn bộ 10 model.
- **Giai đoạn 2 (nếu quan sát thấy model linear/SVM/KNN kém bất thường)**: chạy lại Evaluation Engine riêng cho nhóm model đó trên feature set hiện tại để đo mức thiệt hại; nếu đáng kể, cân nhắc feature set riêng cho nhóm này (thêm 1 Optuna study nữa, không bắt buộc ngay từ đầu).

## Sampler & Pruning
```python
study = optuna.create_study(
    study_name="feature_selector",
    storage="sqlite:///optuna_studies.db",
    direction="maximize",
    sampler=optuna.samplers.TPESampler(),
    pruner=optuna.pruners.MedianPruner(),
    load_if_exists=True,
)
study.optimize(objective, n_trials=config["optuna"]["n_trials_feature_selector"])
```

## Output
`selected_feature_set_v{n}.json`:
```json
{
  "version": 3,
  "created_at": "2026-07-24T00:00:00Z",
  "epsilon": 0.0012,
  "features": [
    {"name": "rsi_18", "fn": "rsi", "params": {"window": 18}},
    {"name": "ema_cross_5_34", "fn": "ema_cross", "params": {"fast": 5, "slow": 34}}
  ],
  "eval_score": {"sharpe": 1.32, "f1_macro": 0.54, "mdd": -0.11}
}
```
File này được DataHub đọc để biết tính cột nào (`02_datahub.md`), và Models đọc để biết dùng cột nào train (`04_models.md`).

## Checklist implementation
- [ ] Viết `build_feature_set(trial_params) -> FeatureSetDef`
- [ ] Viết `compute_features_and_labels(feature_set, epsilon) -> (features_df, labels)` — gọi lại module `indicators/` + `labels_h1` logic
- [ ] Viết `evaluate_with_proxy_model(...)` — gọi Evaluation Engine (`05_evaluation_engine.md`)
- [ ] Setup Optuna study với storage `optuna_studies.db`
- [ ] Export `selected_feature_set_v{n}.json` sau khi study hoàn thành, kèm versioning (không ghi đè version cũ)
- [ ] Job weekly gọi toàn bộ flow này, có `filelock` nếu ghi chung file với job khác (`09_storage_and_concurrency.md`)
