# Mở AQUAVERSE local trên Mac

1. Giải nén thư mục dự án vào một nơi bạn có quyền ghi.
2. Cài Python 3.10+ và Node.js 22+ nếu máy chưa có.
3. Nhấn đúp `START_AQUAVERSE.command`; nếu macOS chặn lần đầu, nhấn chuột phải → Open.
4. Trình duyệt mở `http://127.0.0.1:8000`. Không cần tài khoản; dữ liệu mẫu là dữ liệu giả lập.
5. Nhấn đúp `CHECK_AQUAVERSE.command` để xem trạng thái; `STOP_AQUAVERSE.command` để dừng.

Dữ liệu SQLite được giữ tại `~/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3`, tách khỏi thư mục mã nguồn. Script không tự xóa dữ liệu và không tự dừng ứng dụng khác nếu cổng 8000 đang bận. Nhật ký chạy ở `~/Desktop/AQUAVERSE_DEMO/logs/server.log`.

Ứng dụng hiện là prototype local: ghi hồ sơ đa loài cơ bản; luồng chuyên sâu và mô phỏng chỉ được bật cho lươn theo phạm vi MVP hiện có. Các phép so sánh kinh tế dùng giả định người dùng nhập, AquaMentor phụ thuộc tài liệu tham khảo được đóng gói, và hệ thống chưa thay thế tư vấn thú y/thủy sản hoặc kiểm nghiệm.

## Nâng cấp từ V2.1 lên V2.2

**Quan trọng:** Dừng server bằng `STOP_AQUAVERSE.command` trong thư mục V2.1 trước khi mở bản V2.2. Bản mới cố ý từ chối chiếm cổng 8000 nếu tìm thấy server từ thư mục khác. Dữ liệu SQLite cũ tiếp tục nằm ở `~/Desktop/AQUAVERSE_DEMO/` và không bị tự xóa.

V2.2 yêu cầu build React mới từ mã nguồn bằng `npm ci` và `npm run build` (launcher thực hiện). Trong ZIP không đóng gói `node_modules` hoặc thư mục `dist` cũ, vì chúng có thể gây chạy nhầm giao diện. Lần chạy đầu bắt buộc có kết nối mạng để cài thư viện.

Sau khi chạy thử, kiểm tra mô hình: `./RUN_MODEL_TESTS.command`; để kiểm thử trực tiếp giao diện: `./RUN_BROWSER_QA.command`.
