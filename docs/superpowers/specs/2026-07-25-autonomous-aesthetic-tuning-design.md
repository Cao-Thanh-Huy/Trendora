# Spec: Autonomous Aesthetic Tuning Skill

## 1. Mục đích (Purpose)
Skill này trang bị cho Agent khả năng tự động tinh chỉnh giao diện (UI/UX) thông qua vòng lặp phản hồi vô hạn sử dụng Vision AI. Thay vì phụ thuộc vào con người duyệt từng thay đổi nhỏ, Agent sẽ tự đóng vai trò Giám đốc Nghệ thuật (Art Director), liên tục tự phê bình và sửa code cho đến khi giao diện đạt được sự hoàn hảo tuyệt đối (điểm ≥ 9/10).

## 2. Tiêu chí Đánh giá Mở rộng (Exhaustive Aesthetic Criteria)
Agent Vision không bị giới hạn ở 3 tiêu chí, mà phải quét toàn diện bộ tiêu chuẩn Thiết kế Hiện đại (Premium Web Design):

1. **Gestalt & Whitespace (Khoảng trắng):** Cân bằng giữa các phần tử, không gian thở (breathing room), không có "khoảng trống chết" vô lý, phân cụm thông tin chính xác.
2. **Optical Alignment (Căn lề quang học):** Bù trừ thị giác cho icon, text, dấu phẩy, khoảng giãn chữ (`letter-spacing`). Mọi thứ phải thẳng hàng tuyệt đối khi nhìn bằng mắt, không chỉ bằng mã CSS.
3. **Typography Hierarchy (Cấp bậc kiểu chữ):** Sự tương phản giữa Header/Body, độ đậm nhạt (font-weight), kích thước (size), và màu sắc (contrast ratio). Khoảng cách dòng (line-height) phải tỉ lệ chuẩn với cỡ chữ.
4. **Color Harmony (Hài hòa màu sắc):** Tương phản nền/chữ (đạt chuẩn accessibility), sắc độ màu hover tinh tế, viền (border) chìm, shadow mềm mại và có định hướng (không dùng shadow đen kịt vô hồn).
5. **Micro-Proportions (Tỷ lệ vi mô):** Tỷ lệ padding của nút bấm/card (VD: tỷ lệ ngang dọc 2:1 hoặc 3:1), sự đồng đều và logic của bo góc (border-radius) giữa các component lồng nhau.
6. **Data Presentation (Trình bày dữ liệu):** Dữ liệu tài chính/bảng biểu có dễ scan không, số thập phân có thẳng hàng (tabular nums) không, dữ liệu âm/dương (đỏ/xanh) có rõ ràng và đúng chuẩn ngữ nghĩa (semantic) không.
7. **Visual Rhythm (Nhịp điệu thị giác):** Sự lặp lại có tính toán của các khối layout để tạo cảm giác quen thuộc, dự đoán được (predictable layout) cho người dùng.

## 3. Vòng lặp Hướng đích (The Iterative Engine)
Khi Skill này được gọi, Agent bắt buộc phải thực thi vòng lặp khép kín sau:

1. **Observe (Nhìn):** Mở Chrome DevTools MCP, chụp ảnh toàn màn hình hoặc component mục tiêu.
2. **Critique (Tự chê):** Dùng Vision AI soi xét theo toàn bộ các tiêu chí trên. Chỉ ra chi tiết các điểm chưa hoàn hảo, dù là 1 pixel thừa.
3. **Score (Chấm điểm):** Tự chấm điểm từ 0.0 đến 10.0 (chấm rất khắt khe, mặc định UI basic chỉ được 4/10).
4. **Plan (Lên phương án sửa):** Ghi lại Log chi tiết cần đổi class Tailwind nào.
5. **Execute (Thực thi):** Sửa code thực tế.
6. **Evaluate (Đánh giá lại):** Chụp ảnh mới, so sánh sự thay đổi, quay lại bước 1.
7. **Exit Condition (Điều kiện thoát):** Vòng lặp chỉ dừng lại khi và chỉ khi bước (3) trả về điểm số **≥ 9.0/10**. Không có giới hạn số lần lặp (Infinite Loop allowed).

## 4. Rào cản An toàn (Guardrails)
Dù được phép lặp vô hạn, nhưng để không phá hỏng code chức năng:
- **Nguyên tắc "Chỉ động vào Vỏ":** Agent chỉ được thay đổi CSS (Tailwind classes), cấu trúc HTML (thêm/bớt thẻ div bọc ngoài, gom nhóm). Tuyệt đối không xóa/sửa logic React, state, hoặc API calls.
- **Micro-commits:** Bắt buộc lưu trữ kết quả cục bộ (nếu cần thiết) để rollback khi hướng đi CSS hiện tại làm điểm số giảm xuống thay vì tăng lên (thuật toán leo đồi - hill climbing).

## 5. Metadata Kỹ năng
- **Tên tệp:** `SKILL.md`
- **Vị trí:** `C:\Users\cthuy\.gemini\config\plugins\superpowers\skills\pixel-perfector\SKILL.md`
- **Mô tả gọi:** Dùng cho quá trình hoàn thiện thiết kế tinh xảo, bắt buộc yêu cầu sự tỉ mỉ, đẹp xuất sắc, tự động hóa cao nhất.
- **Lệnh tắt:** `/pixel-perfector`
