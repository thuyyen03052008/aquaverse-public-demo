# AQUAVERSE — Quy trình chuẩn bị thử nghiệm thực địa

## Phạm vi

Đây là **bộ tài liệu chuẩn bị**, chưa có thử nghiệm với nông dân được thực hiện trong lần phát triển này. Phải có sự đồng ý rõ ràng và bảo vệ dữ liệu trước khi thu thập thông tin thật.

## Trước khi mời người tham gia

- Kiểm thử cuối trên Mac: backend, React build, Chromium, WebKit, Safari thủ công và cơ sở dữ liệu khôi phục.
- Đóng mọi lỗi bảo mật mức nghiêm trọng/cao; dùng HTTPS, tài khoản riêng, giới hạn truy cập.
- Công bố rõ dữ liệu nào lưu trên máy chủ, thời gian lưu, ai có quyền và cách xóa/xuất dữ liệu.
- Không dùng thông tin GPS chính xác hoặc báo cáo tài chính thật nếu chưa có cơ chế đồng ý và bảo mật thích hợp.
- Chỉ dùng các tham số nuôi giả định; không cho phép AI ra quyết định điều trị tự động.

## Phiên kiểm thử đề xuất (có giám sát)

1. Tạo trại và 3 bể trong không gian thử nghiệm.
2. Tạo một vụ nuôi lươn mẫu.
3. Ghi 2 lần cho ăn, 1 lần đo nước, 1 mẫu tăng trưởng, 1 khoản chi.
4. Sửa một bản ghi và kiểm tra lịch sử.
5. Chạy hai kịch bản với giá thức ăn khác nhau; giải thích sự khác biệt.
6. Hỏi AI tổng thức ăn 7 ngày và một câu hỏi kiến thức lươn có nguồn.
7. Xuất Hồ sơ PDF và đối chiếu số liệu.

## Chỉ số đo thực

- Tỷ lệ hoàn thành từng nhiệm vụ (đếm thật, không suy đoán).
- Thời gian nhập một lần cho ăn và số lần cần trợ giúp.
- Số lỗi lưu và số bản ghi trùng.
- Mức độ hiểu rằng AquaSim là giả định.
- Mức độ tìm thấy nguồn và hiểu giới hạn của AquaMentor.
- Nhận xét về bố cục và tính đọc được trên điện thoại.

## Điều kiện dừng thử nghiệm

Dừng nếu có lộ thông tin cá nhân, mất dữ liệu, sai lệch tổng kế toán không giải thích được hoặc diễn giải sai kết quả giả định thành khuyến nghị chắc chắn.

## Kết luận

Không được đánh dấu "pilot thành công" trước khi thực sự có người tham gia, dữ liệu đánh giá và biên bản tổng hợp đã được xác minh.

## Bổ sung về PDF tra cứu

Các PDF nhập thủ công **không tự động được đưa vào thư viện chung**. Chỉ quản trị viên chủ động cho phép `AQUAVERSE_ENABLE_IMPORTED_PDF_RETRIEVAL=1` sau khi xác minh tài liệu được phép chia sẻ cho toàn bộ tài khoản; chế độ demo công khai luôn vô hiệu hóa. Không nhập nhật ký hoặc tài liệu riêng của hộ nuôi vào thư viện chung. Bản này chưa cung cấp phân quyền truy xuất tài liệu PDF cá nhân theo từng người.
