# AQUAVERSE — Báo cáo tình trạng 5 mốc (bản nguồn, chưa nghiệm thu cuối)

**Ngày:** 05/12/2026
**Trạng thái:** **ỨNG VIÊN DEMO HỌC THUẬT / CHƯA SẴN SÀNG VẬN HÀNH CÔNG KHAI**.

| Mốc | Thực hiện trong nguồn hiện tại | Chưa thể xác nhận |
|---|---|---|
| 1. Nền tảng | Cấu trúc FastAPI/React, bảo vệ SQLite bằng kiểm thử, script khởi động/backup; các test regression | Build frontend bản cuối và nghiệm thu Safari native trên Mac |
| 2. AquaFarm / AquaSim | Bản đồ 2D, nhật ký, GPS/ảnh, mô phỏng theo ngày, so sánh và lưu kịch bản | Trải nghiệm 20 bể trên Mac sau build cuối, hiệu chuẩn sinh học |
| 3. Liên thông | Ngữ cảnh bể/vụ, API tích hợp, lịch sử thật tách biệt kịch bản, Hồ sơ PDF | Browser QA Mốc 3 bản cuối trên Mac |
| 4. RAG / mô hình | Thêm tri thức **phạm vi hẹp** có dẫn nguồn FAO cho tôm thẻ/cá tra; đánh giá offline 12 ca; mô hình giả định được ghi công thức | Đánh giá chuyên gia RAG, dữ liệu thực để hiệu chuẩn tăng trưởng/FCR, kết quả LLM với API thực |
| 5. Bảo mật/vận hành/pilot | Thêm chống dò mật khẩu mức một tiến trình, bài test quyền dữ liệu, script nghiệm thu cuối, hướng dẫn pilot | Kiểm toán bảo mật triển khai công khai, quản lý nhiều worker, nghiệm thu người dùng thực |

## Kết quả đã chạy trong môi trường phát triển này

- `python -m pytest -q backend/tests`: **114 passed** (backend, dữ liệu giả độc lập).
- `node --test --experimental-strip-types tests/frontend/farm_layout.test.mjs`: **5 passed**.
- `cd backend && python -m app.mentor_evaluation`: **12/12 tình huống chọn nguồn / từ chối PASS** (không đo tính đúng chuyên môn).
- Kiểm tra cú pháp TypeScript/TSX bằng compiler API: chưa tương đương `tsc -b`.
- `npm ci`: **KHÔNG HOÀN TẤT** do npm registry không truy cập được từ môi trường thực thi này. Chưa có React production build hoặc browser QA cuối đáng tin cậy.

**Quan trọng:** không phát biểu "5 mốc đã hoàn thành 100%" hay "production-ready" khi các mục chưa nghiệm thu kể trên vẫn tồn tại. Không dùng dữ liệu demo như bằng chứng hiệu quả nuôi thật.

## Quy trình nghiệm thu cuối trên Mac

1. Giữ nguyên các bản AquaVerse cũ và database Mac thật; giải nén thư mục mới riêng.
2. Chạy `bash RUN_FINAL_ACCEPTANCE.command` từ thư mục mới.
3. Mở `docs/qa/final/FINAL_LOCAL_ACCEPTANCE.md` và `docs/qa/final/FINAL_LOCAL_ACCEPTANCE.json`.
4. Nếu các bước tự động đạt, cần nghiệm thu Safari native và các yêu cầu phải có người thực / dữ liệu thực.
5. Chỉ sau khi xử lý các lỗi và điều kiện thực tế, mới cân nhắc bản sử dụng cho đơn vị ngoài nhóm.

**Không triển khai chế độ auto-login demo lên Internet.**
