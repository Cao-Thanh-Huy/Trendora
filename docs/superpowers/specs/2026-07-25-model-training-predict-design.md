# Model Training & Predict Service Architecture Design (Phase 5 & 6 Fix)

## 1. Mục đích (Purpose)
Luồng dự đoán (Predict Service) hiện tại đang bị hardcode chỉ chạy duy nhất mô hình LightGBM, dẫn đến Aggregator không thể tổng hợp đủ 10 model như Phase 6 yêu cầu. Hơn nữa, tính năng "Train All Models" trên UI chưa được thiết kế chuẩn để xử lý quá trình huấn luyện (đặc biệt là HPO) tốn thời gian dài. Design này định nghĩa lại luồng Training và Predict cho toàn bộ 10 model.

## 2. Các quyết định thiết kế (Design Decisions)

Dựa vào các câu trả lời từ phiên `/grill-me`, kiến trúc được thống nhất như sau:

- **Kiến trúc Predict**: Chạy *tuần tự* (For-loop) 10 model để cực kỳ an toàn về RAM. Chấp nhận tốc độ chậm vài giây.
- **Xử lý Lỗi Predict**: Nếu 1 model bị lỗi/quăng Exception, log lỗi đó, *bỏ qua* model đó và truyền các model thành công cho Aggregator. Hệ thống không được crash.
- **Tiến trình Training (Train All)**: API `/api/models/train_all` sẽ bắn lệnh chạy *Background Job* (APScheduler) một cách tuần tự (1 xong tới 2) và trả về HTTP 200 ngay lập tức để không làm đơ giao diện UI.
- **Chế độ Training**: "Train All" sẽ tự động kích hoạt tối ưu siêu tham số (*HPO với Optuna*) cho toàn bộ 10 model.
- **Factory Pattern**: Thay vì if-else dài ngoằng, tạo `ModelFactory` trong `models/` để tự động load đúng class Wrapper dựa trên tiền tố của `model_id`.
- **Chuẩn hóa Đầu ra (Output Normalization)**: Mọi Wrapper bắt buộc trả về đúng 2 giá trị chuẩn: `direction` (chuỗi BUY/SELL/FLAT) và `confidence` (số float 0.0 - 1.0). Aggregator chỉ việc nhận vào.
- **UI & DB Status**: Khi bắt đầu Train, hệ thống ghi ngay vào `registry.db` (`models` table) với status=`TRAINING`. UI (trang Models) đọc status này và hiện badge màu Vàng. Xong thì update lên `ACTIVE` (badge màu Xanh).
- **Features Input**: Data loader khi training sẽ tự động fetch toàn bộ các cột kiểu số (trừ cột `ts`) từ bảng DuckDB `features_m1` làm input features. Đảm bảo tính linh hoạt tự động.

## 3. Các thay đổi dự kiến (Proposed Changes)

1. **`core_engine/models/registry.py`**:
   - Thêm trạng thái `TRAINING` vào các hàm liên quan.
   - Hàm insert model mới cần nhận status mặc định là `TRAINING`.

2. **`core_engine/models/factory.py` (Mới)**:
   - Xây dựng `ModelFactory` để mapping tiền tố (ví dụ "xgboost") ra instance của class (ví dụ `XGBoostWrapper`).

3. **`core_engine/models/trainer.py`**:
   - Viết hàm `run_train_all_job()` chạy tuần tự 10 model với vòng lặp. Hàm này gọi Optuna (HPO) cho từng model.
   - Tự động query DuckDB `features_m1` lấy full column name.

4. **`api/routes/models_api.py` (hoặc `api/main.py`)**:
   - Endpoint `POST /api/models/train_all` ném task `run_train_all_job` vào APScheduler và trả về HTTP 200 ngay lập tức.

5. **`core_engine/predict/predict_service.py`**:
   - Sửa hàm `run_predict()`: Xóa hardcode "lightgbm". Dùng `ModelFactory` load Wrapper. 
   - Thêm `try-except` bọc quanh lệnh `predict()` của từng model. 

## 4. Kiểm thử (Testing & Validation)
- Mở trang Models, bấm "Train All Models".
- Quan sát badge lập tức đổi sang "TRAINING" màu vàng.
- Đợi Job chạy xong, badge đổi sang "ACTIVE" màu xanh.
- Chờ vòng lặp predict kế tiếp, giao diện "Live Signal" trên Dashboard không còn báo "Waiting for data..." mà hiện BUY/SELL/FLAT đàng hoàng.
