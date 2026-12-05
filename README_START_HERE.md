> **2026-12-03 continuation:** The Digital Farm Mapping features are implemented in source. See `COMPLETION_IMPLEMENTATION_REPORT_20261203.md` for verification, limits, and Mac synchronization status.

# AQUAVERSE REDESIGNED — Chạy trên Mac (ứng viên demo, chưa nghiệm thu trình duyệt)

**AQUAVERSE**: một trang giới thiệu và **4 khu vực người dùng**: AquaFarm / AquaSim / AquaMentor / Hồ sơ. Giao diện React TypeScript viết mới theo hình tham khảo, tích hợp FastAPI + SQLite hiện có. Có sẵn route `/legacy` để truy cập công cụ cũ khi cần, không có menu riêng.

## Chạy nhanh trên macOS

1. Giải nén ZIP vào `~/Downloads` hoặc thư mục bạn chọn. Tên thư mục mặc định `AQUAVERSE_REDESIGNED_FINAL`.
2. Cài **Python 3.10+** và **Node.js 22+** (bao gồm npm). Máy cần Internet trong lần cài đầu để tải thư viện. Giữ an toàn dữ liệu local cũ; script không tự xoá SQLite.
3. Mở Terminal và chạy:

```bash
cd ~/Downloads/AQUAVERSE_REDESIGNED_FINAL
chmod +x *.command
./START_AQUAVERSE.command
```

4. Truy cập `http://127.0.0.1:8000/` khi script báo server sẵn sàng. Trên đầu trang sẽ có **Trang chủ • Farm • Mô phỏng • AI Mentor • Hồ sơ**.
5. Dừng bằng `./STOP_AQUAVERSE.command` trong **chính thư mục phiên bản đã khởi động**.

**Nếu gặp lỗi npm:** chạy `node -v` (>=22), `npm -v`, kiểm tra Internet rồi chạy lại script. Lần build mới là bắt buộc; tệp `frontend/dist` có sẵn trong mã nguồn cũ, **không được xem là bản build của giao diện mới**.

**Nếu báo port 8000 bận:** dừng bản AQUAVERSE cũ bằng script STOP trước; không nên tự kill process ngẫu nhiên.

## Dùng thử các khu vực

- **Trang chủ:** hero thế giới dưới nước và 4 thẻ dẫn đến các chức năng.
- **Farm:** tạo trang trại → tạo ao/bể → tạo vụ nuôi → bấm vào bể trên bản đồ 2D → nhập nhật ký → di chuyển vị trí ao với điều khiển → tải lại để kiểm tra lưu trạng thái.
- **Mô phỏng:** chọn lươn, cá hoặc tôm → chỉnh kịch bản → chạy, dừng và so sánh kết quả giả định. Không ghi đè lịch sử thật.
- **AI Mentor:** hỏi kỹ thuật, chọn ngữ cảnh vụ nuôi đã có, xem nguồn/trạng thái năng lực RAG; có lưu/lựa chọn/xóa hội thoại. Chỉ có AI tạo sinh khi cấu hình LLM API được cấp phép; nếu không là tra cứu bằng chứng và giải thích rõ giới hạn.
- **Hồ sơ:** chọn vụ nuôi → xem thẻ nhận diện cấp **lô/vụ nuôi** → timeline từ SQLite → xuất PDF tiếng Việt. Không phải chứng nhận pháp lý và không nhận diện từng con nếu chưa có mã riêng.

## Kiểm thử trên Mac

```bash
./RUN_ALL_TESTS.command
# Chạy server trước rồi:
./RUN_BROWSER_QA.command
```

QA trình duyệt tạo một trại mang nhãn `[GIẢ LẬP] QA_2D_...` trong DB demo, **không chạy trên DB dữ liệu thật**. Ảnh chụp thật và kết quả nếu chạy thành công nằm tại `docs/qa/redesign/`.

## Dữ liệu & quyền riêng tư

- Database local: `~/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3`.
- Server mặc định chỉ nghe trên `127.0.0.1`, phù hợp demo cá nhân, không phải triển khai công khai.
- Trước khi thử với dữ liệu thật, hãy sao lưu SQLite và xem `KNOWN_LIMITATIONS.md`.
- Ảnh `docs/APPROVED_UI_REFERENCE.png` là ảnh **định hướng thiết kế**, **không** phải ảnh chụp màn hình đã build.

## Tình trạng kiểm thử của bản nguồn này

- Backend Python pytest: **66/66 PASS** trên môi trường kiểm thử Linux.
- TS/TSX syntax/transpilation: **18/18 PASS** bằng TypeScript toàn cục; **không thay thế `tsc -b`**.
- PDF tiếng Việt: đã tạo từ SQLite thử nghiệm và render/kiểm tra một trang thực.
- **Chưa xác minh:** `npm run build`, Playwright browser E2E, Safari/macos native.

Do vậy đây là **source release candidate**, chưa đạt nghiệm thu 100% theo tiêu chí của đề bài. Xem `TEST_REPORT.md` và `KNOWN_LIMITATIONS.md`.
