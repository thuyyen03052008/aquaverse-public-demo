# AQUAVERSE — Triển khai

## Hiện có thể thử nghiệm gì?

1. `bash RUN_PRODUCTION_ACCEPTANCE.command`: nghiệm thu tự động trên Mac, database tạm (không lưu sản xuất).
2. `bash CREATE_PILOT_USER.command`: tạo tài khoản bằng mật khẩu cho DB riêng.
3. `bash START_AQUAVERSE_PILOT.command`: chạy pilot cục bộ port 8010, lưu dữ liệu bền vững ở Documents; `bash STOP_AQUAVERSE_PILOT.command` để dừng.

## Công khai trên Internet: chưa được nghiệm thu

Đừng deploy bản `RUN_NEW_UI_LOCAL_QA.command` hoặc script pilot lên môi trường Internet. Trước khi public phải chứng minh HTTPS+secure cookies, có PostgreSQL/durable storage phù hợp và migration an toàn, giữ ảnh tải lên, phân quyền, monitoring, backup và khôi phục, rate limit phân tán, kiểm thử tải, kiểm thử bảo mật độc lập và browser E2E đầy đủ.

Không cung cấp sẵn cấu hình cloud là bảo đảm sản phẩm đã đủ an toàn. Việc chuyển host, DNS, dữ liệu thật và đăng ký tài khoản người dùng ngoài Internet phải được người chủ dự án phê duyệt.
