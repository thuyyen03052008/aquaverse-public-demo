# AQUAVERSE — Báo cáo QA hiện tại (bằng chứng tại sandbox)

**Ngày:** 2026-12-05. **Trạng thái:** RELEASE CANDIDATE, **CHƯA PRODUCTION-READY**.

| Hạng mục | Trạng thái | Bằng chứng / giới hạn |
|---|---|---|
| Backend FastAPI | **PASS 117/117** | `QA_BACKEND_FULL.log`, `backend/tests/` |
| Serious Game focused tests | **PASS 11/11** | `qa_game.log`; thêm 3 bài contract mới |
| TypeScript/TSX syntax | **PASS (syntax only)** | Transpile TypeScript toàn bộ source, 0 syntax diagnostics |
| TypeScript typecheck đầy đủ | **NOT RUN** | Không có đầy đủ `node_modules` trong môi trường sandbox |
| React Vite production build | **NOT RUN** | Chưa giải quyết npm install trong sandbox (hạn chế môi trường) |
| Frontend unit tests | **NOT RUN** | Cần `tsx` dependencies, chạy trên Mac |
| Chromium / WebKit UI QA mới | **NOT RUN** | Có script để chạy trên Mac nhưng chưa có kết quả |
| Safari native / điện thoại thật | **NOT VERIFIED** | Cần kiểm tra trên thiết bị |
| Persistent local pilot database | **IMPLEMENTED, NOT VERIFIED ON MAC** | `CREATE_PILOT_USER.command`, `START_AQUAVERSE_PILOT.command` |
| Backup/restore integration | **BACKEND TESTS PASS; MAC PILOT NOT RUN** | Tool kiểm tra SQLite có sẵn, chạy trước startup |
| Secure multi-user public deployment | **NOT VERIFIED** | Chưa kiểm tra HTTPS/hosted database, threat modeling, tải thực tế |
| Kết quả nuôi sinh học | **NOT FIELD VALIDATED** | Công thức giả định, chưa hiệu chuẩn thực địa |

### Sửa lỗi có bằng chứng

- Đổi frontend Connected Mode sang API Serious Game `POST /api/simulation/game/timeline`, không nội suy số sinh học trên React.
- Đưa `feed_actions`/`price_events` và kịch bản đã lưu vào đúng backend; so sánh kịch bản giữ nguồn giả định.
- Bổ sung metadata có kiểm tra quyền ở API danh sách kịch bản.
- Ngăn hiển thị báo cáo demo ở Connected Mode khi chưa có kết quả được máy chủ xác nhận.
- Dọn lịch sử trò chuyện cũ khi đổi người dùng và gắn cặp scenario IDs cho câu hỏi so sánh có quyền.
- Bỏ khai báo `esbuild` xung đột trực tiếp với Vite8 trong package.json.
- Tách pilot SQLite lưu bền vững (8010) khỏi QA database tạm (8001).

### Khối nghiệm thu bắt buộc tiếp theo

1. Chạy `RUN_PRODUCTION_ACCEPTANCE.command` trên Mac, đọc báo cáo kết quả.
2. Đăng nhập tài khoản pilot trên 8010 và chạy luồng tạo trại → bể → vụ nuôi → ghi nhật ký → hồ sơ → tải PDF → khởi động lại → kiểm tra dữ liệu còn.
3. Trên AquaSim: điều chỉnh kịch bản → cho ăn thêm → biến động giá → lưu → mở lại → so sánh qua AquaMentor.
4. Thử kiểm tra 2 người dùng không thấy dữ liệu của nhau; kiểm thử ngoại lệ Internet, file upload, mobile, và Safari native.
5. Thử nghiệm với ít nhất một người nuôi thật trước khi tuyên bố vận hành thực địa.

**Kết luận:** 117 backend tests PASS không đồng nghĩa mọi UI đã được nghiệm thu hoặc sản phẩm đã được kiểm chứng khoa học.
