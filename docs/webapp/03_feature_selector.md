# Webapp 03 — Feature Selector

## Mục đích
Xem kết quả Optuna study của Feature Selector, lịch sử version của `selected_feature_set`.

## UI Elements
- **Study progress**: số trial đã chạy / tổng, best score hiện tại (đọc trực tiếp từ `optuna_studies.db`).
- **Best feature set hiện hành**: hiển thị đẹp danh sách feature + param (từ `selected_feature_set_v{n}.json`), kèm `eval_score`.
- **Version history**: bảng liệt kê các version cũ, so sánh `eval_score` giữa các version, cho phép rollback (đổi feature set đang dùng ở DataHub — thao tác nhạy cảm, cần confirm dialog rõ ràng).
- **Trigger manual run**: nút "Chạy Feature Selector ngay" (gọi job thủ công, ngoài lịch weekly).

## Data source
- `GET /api/feature_selector/study_progress` (đọc Optuna study qua `optuna.load_study()`)
- `GET /api/feature_selector/versions`
- `POST /api/feature_selector/set_active_version/{version}`
- `POST /api/feature_selector/run` (trigger job, trả job_id để poll status ở trang Jobs & Logs)

## Checklist
- [ ] Component `StudyProgressCard`
- [ ] Component `FeatureSetTable` (hiển thị list feature + param dạng đẹp, không phải raw JSON)
- [ ] Component `VersionHistoryTable` + confirm dialog cho rollback
- [ ] Backend route đọc Optuna study — lưu ý: chỉ đọc, không ghi qua route này
