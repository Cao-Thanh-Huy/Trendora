# Webapp 08 — Aggregator Config

## Mục đích
Xem trọng số hiện tại từng model trong Ensemble, method đang dùng.

## UI Elements
- **Weights table/chart**: 10 model + trọng số hiện tại (bar chart trực quan).
- **Method indicator**: đang dùng weighted voting (hoặc stacking nếu đã nâng cấp) — hiển thị rõ, không cho đổi qua UI ở v5 (method thay đổi qua config, tránh user bấm nhầm).
- **Lookback window control**: hiển thị `lookback_days` đang dùng để tính rolling performance (chỉ xem, không sửa qua UI ở v5 — sửa qua config.yaml).

## Data source
- `GET /api/aggregator/current_weights`
- `GET /api/aggregator/config` (method, lookback_days — read-only display)

## Checklist
- [ ] Component `WeightsBarChart`
- [ ] Component `MethodConfigDisplay` (read-only)
