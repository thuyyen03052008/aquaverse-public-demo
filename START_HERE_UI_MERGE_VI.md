# AQUAVERSE — Bản tích hợp thử nghiệm giao diện Google AI Studio (RC)

Đây là bản ghép **frontend Google AI Studio** với bản sao **backend FastAPI từ gói Final 5M**. Không thay thế bản cũ và không triển khai công khai.

## Chạy thử trên Mac

1. Giải nén ZIP vào thư mục Downloads, giữ nguyên thư mục `AQUAVERSE_UI_INTEGRATION_RC`.
2. Mở Terminal và chạy:

   ```bash
   cd ~/Downloads/AQUAVERSE_UI_INTEGRATION_RC
   bash RUN_NEW_UI_LOCAL_QA.command
   ```

3. Nếu Vite build thành công, Safari sẽ mở tại **http://127.0.0.1:8001**.
4. Bấm **tài khoản ở góc phải → Connected Mode → Demo Session**. Tạo trang trại thử nghiệm; thử AquaFarm, mô phỏng, trợ lý và hồ sơ. Dữ liệu **tạm thời** sẽ bị xóa khi dừng lệnh bằng Ctrl+C.
5. Giữ bản AQUAVERSE cũ tại cổng 8000 nguyên vẹn. Đừng chép đè frontend vào đó.

### Những gì đã chỉnh trong bản RC

- AquaFarm: Ghép đúng 3 API `map` (tọa độ), `units` (danh sách đơn vị nuôi), `cycle-overview` và tải chu kỳ đầy đủ để điền vào sơ đồ. Không giả mạo số bể hoặc dữ liệu vụ nuôi.
- AquaSim: đọc đúng `result` trong payload của `/api/simulation/preview`. **Hành động cho ăn và thay nước hiện chỉ là hiệu ứng minh họa** khi chạy trên adapter kịch bản cũ, không giả vờ cập nhật kết quả khoa học.
- AquaMentor: chuẩn hóa nguồn, trạng thái `rag_llm` và `evidence_only`, cảnh báo của backend.
- Passport: dùng API hồ sơ hiện hành, đọc riêng `summary`, `units`, `cycles` và `catalog` để hiển thị thông tin có thật.
- Mặc định `Connected Mode` trên bản local đã build, khác với Google AI Studio Preview.

### Giới hạn nghiệm thu

- 114 backend tests PASS trong môi trường phân tích.
- Đã kiểm tra cú pháp 47 tệp TypeScript/TSX: không có lỗi phân tích cú pháp.
- **Chưa thể xác nhận React production build** trong môi trường phân tích vì npm registry không thể tải dependency. Mac sẽ thực hiện bước này trong script. Không coi bản RC là nghiệm thu cuối.
- Không xác nhận đầy đủ luồng kiểm thử browser, Safari, phân quyền, mô phỏng khoa học hay dữ liệu hiện trường.
- Trạng thái của các biểu mẫu, mô phỏng và hộ chiếu vẫn cần kiểm thử tích hợp có lưu và tải lại.
- Để chạy trực tiếp trên dữ liệu người dùng thật, cần sửa các hạn chế còn lại và kiểm thử với bản sao database.

### Bảo vệ dữ liệu

Script gắn `AQUAVERSE_DATABASE_URL` vào SQLite tạm trong thư mục `mktemp`, bật chế độ QA loopback (8001), và không sử dụng `~/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3`. Script không tắt tiến trình tại cổng 8000 hoặc cập nhật GitHub.

