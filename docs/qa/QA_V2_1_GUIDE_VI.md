# AQUAVERSE V2.1 — Nghiệm thu trình duyệt local (Mac)

Bản QA này **không thay thế phần còn thiếu về AI/RAG, kiểm chứng mô hình kinh tế hoặc triển khai thương mại**. Mục tiêu là kiểm tra thực sự giao diện React và API FastAPI + SQLite trước khi phát triển tính năng mới.

## Chạy trên MacBook

1. Giải nén ZIP và mở Terminal tại thư mục `AQUAVERSE_V2.1_QA_Local`.
2. `chmod +x START_AQUAVERSE.command STOP_AQUAVERSE.command CHECK_AQUAVERSE.command RUN_BROWSER_QA.command`
3. `./START_AQUAVERSE.command`
4. Sau khi Safari/Chrome mở, đóng cửa sổ trình duyệt cũng không ảnh hưởng server local; giữ server chạy.
5. Trong Terminal, chạy `./RUN_BROWSER_QA.command`.
6. Xem `docs/qa/latest/results.json`, `desktop.png`, `mobile.png`.

Lần đầu cần cài Python 3.10+, Node.js 22+, Internet để cài dependencies và trình duyệt Chromium của Playwright. Kiểm thử sử dụng **dữ liệu giả lập**, tạo một trang trại tên `QA_DEMO_...` trong SQLite local, không tự xóa trang trại sau khi kết thúc. Không chạy script trên database có dữ liệu thật.

Nếu `RUN_BROWSER_QA.command` báo lỗi cài Chromium, thử trong thư mục dự án:

```bash
./.venv/bin/python -m playwright install chromium
```

Nếu script đã chạy xong, gửi file `docs/qa/latest/results.json` để phân tích lỗi. Nếu chưa thể mở app, chạy `./CHECK_AQUAVERSE.command` và xem `~/Desktop/AQUAVERSE_DEMO/logs/server.log`.

## Các kiểm tra tự động

- Mở trang React và tự tạo phiên demo local.
- Có kết nối API.
- Tạo trang trại giả lập và xác thực thông báo lưu từ server.
- Làm mới trình duyệt và xác thực tên trang trại còn tồn tại.
- Mở AquaFarm, AquaDecision, AquaMentor, AquaConnect và Tổng quan.
- Thu thập lỗi JS không bắt được.
- Đánh giá thanh menu và tràn ngang ở khung nhìn 390 px.
- Chụp màn hình desktop và mobile.

## Nghiệm thu thủ công bắt buộc (chưa được tự động hóa)

1. Tạo một bể lươn và vụ nuôi lươn, ghi lại lượng thức ăn và pH, DO giả lập.
2. Thử AquaDecision với thông số giả định, đối chiếu kết quả bằng phép tính độc lập.
3. Hỏi AquaMentor về một chủ đề có và một chủ đề không có trong tài liệu; kiểm tra trích dẫn.
4. Tạo lô thu hoạch, thử QR và xác thực chỉ dữ liệu được phép công khai xuất hiện.
5. Kết thúc vụ nuôi có lô thu hoạch; bảo đảm không có cảnh báo thành công giả khi thao tác bị từ chối.
6. Tắt server, mở lại, kiểm tra toàn bộ dữ liệu vẫn hiện hữu.
7. Kiểm thử bằng Safari trên Mac thật và ghi nhận tất cả lỗi phát sinh.

## Giới hạn rõ ràng

Bộ kiểm thử này được **thêm và kiểm tra cú pháp**, nhưng môi trường đánh giá đang chặn việc Chromium truy cập địa chỉ local nên không có kết quả pass của E2E để báo cáo. Phần thay đổi CSS mobile được cập nhật cả source và asset biên dịch có sẵn; cần xác minh bằng trình duyệt trên Mac thật. Kiểm thử macOS chưa được chạy trong môi trường Linux.
