# AQUAVERSE — Tích hợp API frontend ↔ FastAPI

## Hợp đồng thực thi

Nguồn chuẩn là FastAPI `GET /openapi.json` trên server thực chạy. Frontend dùng `frontend/src/api/client.ts` cho cookie `credentials: include`, CSRF `X-AQUAVERSE-CSRF`, và các lỗi HTTP.

### AquaFarm
- `GET/POST /api/farms`
- `GET/POST /api/farms/{farm_id}/units`
- API `/api/farms/{farm_id}/map`, `.../map/generate`, ảnh, GPS, layout, cycle-overview
- API nhật ký `/api/cycles/{id}/feeding-records`, `water-records`, `growth-samples`, `expenses`, `care-activities`, `summary`

**Trạng thái:** Có adapter; nghiệm thu đọc/ghi/khôi phục dữ liệu thực trên giao diện mới vẫn cần kết quả từ Mac.

### AquaSim
- `POST /api/simulation/game/timeline`: kết quả `days[]` xác nhận bởi Python.
- `GET/POST /api/simulation/game/scenarios`, `GET /api/simulation/game/scenarios/{id}`: lưu/đọc kịch bản do user sở hữu.
- Tính theo `price_events` và `feed_actions` (không tự đổi tăng trọng khi người dùng cho thêm thức ăn).
- `frontend/src/api/game.ts`: adapter mới; kết quả normalize cho các component báo cáo/so sánh UI đã duyệt.
- Bản hiện tại không mô phỏng tác động hóa học của nước hoặc bệnh; chỉ có animation minh họa đối với thiết bị chưa được mô hình hóa.

### AquaMentor
- `GET /api/mentor/status`, `GET /api/mentor/sources`, `POST /api/mentor/ask`, history endpoints.
- `scenario_ids` chỉ gửi cùng ngữ cảnh vụ nuôi có quyền tương ứng, không giả lập câu trả lời về kịch bản đã lưu.

### Hồ sơ
- `GET /api/cycles/{id}/passport`, `.../passport.pdf` và lịch sử.
- Đã đưa danh sách saved-game scenario về API mới, nhưng kết quả PDF thực tế vẫn cần QA trên browser.

### Chưa thể tuyên bố hoàn tất

Tất cả browser scenarios CRUD, đánh giá RAG trên giao diện, PDF với dữ liệu thực, phân quyền 2 tài khoản trên Mac, và hosting HTTPS cần được kiểm thử trước khi public.
