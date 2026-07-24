# 04 — Models

## Mục đích
Train **10 model active cùng lúc**, tất cả nhẹ/nhanh/CPU-friendly, không Deep Learning. Mỗi model có HPO riêng qua Optuna, dùng chung Evaluation Engine làm objective.

## Danh sách 10 model
| # | Model | Thư viện | Ghi chú |
|---|---|---|---|
| 1 | LightGBM | `lightgbm` | boosting, thường mạnh nhất cho tabular |
| 2 | XGBoost | `xgboost` | boosting |
| 3 | CatBoost | `catboost` | boosting, xử lý categorical tốt |
| 4 | RandomForest | `sklearn` | tree-based |
| 5 | ExtraTrees | `sklearn` | tree-based, ít overfit hơn RF |
| 6 | LogisticRegression | `sklearn` | linear, cần chuẩn hóa feature |
| 7 | RidgeClassifier | `sklearn` | linear |
| 8 | SVM (linear kernel) | `sklearn` | cần chuẩn hóa feature, chậm hơn nếu data lớn |
| 9 | KNN | `sklearn` | cần chuẩn hóa feature, nhạy với curse of dimensionality |
| 10 | SARIMAX | `statsmodels` | output continuous → threshold hóa thành 3 lớp |

## HPO per model (Optuna, chung storage `optuna_studies.db`, study name riêng từng model)
Ví dụ LightGBM:
```python
def objective_lightgbm(trial):
    params = {
        "num_leaves": trial.suggest_int("num_leaves", 15, 127),
        "max_depth": trial.suggest_int("max_depth", 3, 12),
        "learning_rate": trial.suggest_float("learning_rate", 0.01, 0.3, log=True),
        "n_estimators": trial.suggest_int("n_estimators", 50, 500),
        "min_child_samples": trial.suggest_int("min_child_samples", 5, 100),
    }
    model = LGBMClassifier(**params)
    return evaluate_model_walk_forward(model, features_df, labels)["sharpe"]

study = optuna.create_study(
    study_name="model_lightgbm",
    storage="sqlite:///optuna_studies.db",
    direction="maximize",
    sampler=optuna.samplers.TPESampler(),
    pruner=optuna.pruners.MedianPruner(),
    load_if_exists=True,
)
```
Tương tự cho từng model — mỗi model có 1 hàm `objective_{model_name}` với search space riêng theo hyperparameter đặc trưng của nó (không hardcode range cố định cho tất cả — mỗi thuật toán có range hợp lý riêng, tham khảo docs chính thức của từng thư viện khi implement).

## SARIMAX — threshold hóa output
SARIMAX cho ra dự đoán giá trị liên tục (giá hoặc % thay đổi). Cần threshold để map sang 3 lớp (up/down/flat). **Threshold này nằm trong search space Optuna riêng của SARIMAX**, không hardcode, không dùng chung `epsilon` của Feature Selector (có thể khác nhau vì bản chất output khác nhau).

## Preprocessing riêng cho model nhạy scale
LogisticRegression, RidgeClassifier, SVM, KNN cần chuẩn hóa feature (StandardScaler hoặc RobustScaler) — bước này nằm trong pipeline train của riêng các model đó, **không** áp dụng chuẩn hóa cho toàn bộ `features_m1` (vì tree-based model không cần và việc scale không ảnh hưởng chúng nhưng không nên biến đổi data gốc dùng chung).

## Checklist implementation
- [ ] Viết `objective_{model}()` cho cả 10 model
- [ ] Viết `train_and_save_model(model_name, best_params) -> artifact_path`
- [ ] Lưu metric đầy đủ (từ Evaluation Engine) vào `models` table trong `registry.db`
- [ ] So sánh với model `status='active'` hiện tại → quyết định promote (logic chi tiết ở `08_backtest.md`)
- [ ] Preprocessing pipeline riêng cho model nhạy scale (lưu scaler cùng artifact)
- [ ] Job weekly orchestrate: train tất cả 10 model tuần tự hoặc song song (cân nhắc số core CPU khả dụng)
