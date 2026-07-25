# Design Spec: Pixel Perfector v2 & Table Balancing

## 1. Vấn đề hiện tại (The Flaw)
- **Column Unbalancing (Cột không cân):** Trong tab `Labels`, cột `PCT_CHANGE` dóng lề phải, cột `DIRECTION` dóng lề trái. Do cơ chế `table-auto` của HTML, nội dung của 2 cột này bị dồn sát vào nhau ở ranh giới giữa 2 cột, tạo ra sự mất cân đối trầm trọng (clusters). Khoảng trống giữa `TS` và `PCT_CHANGE` thì lại quá lớn.
- **Pixel Perfector mù lòa:** Skill `/pixel-perfector` hiện tại chỉ tập trung vào lề (alignment) của từng cell độc lập mà bỏ qua **Bố cục tổng thể (Macro-Layout)** và **Tỷ lệ phân bổ cột (Column Distribution)**.

## 2. Giải pháp cho TableViewer
- **Phương án 1 (Equal Width):** Sử dụng `table-fixed w-full`. Mọi cột sẽ chia đều width (ví dụ 3 cột thì mỗi cột chiếm 33.3%). 
- **Phương án 2 (Width-based on Header):** Gán width tối thiểu hoặc giới hạn width cho các cột số để không bị giãn quá mức.
- **Phương án 3 (Alignment Reset):** Đối với các bảng có cột dóng trái/phải xen kẽ, tự động chèn thêm không gian (padding/margin) hoặc thay đổi chiến lược căn lề (ví dụ: tất cả căn trái trừ khi là cột cuối cùng).

## 3. Cập nhật Skill /pixel-perfector
Cần bổ sung tiêu chí **"Macro Column Balance" (Cân bằng Cột Tổng thể)** vào luật chơi:
- "Look at the gaps between columns. Are any columns clustering together? Is the space distributed evenly?"
- Chống nguỵ biện: "Nhìn 1 dòng thì đẹp nhưng nhìn cả bảng bị lệch trọng tâm."
