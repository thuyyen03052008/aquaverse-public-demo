# AQUAVERSE M2 — Chạy thử trên Mac (bản lập trình, chưa nghiệm thu)

**Không xóa hoặc ghi đè thư mục AQUAVERSE_MILESTONES_PROGRESS đã nghiệm thu Mốc 1.**

1. Giải nén gói mới vào Downloads, giữ nguyên thư mục mới `AQUAVERSE_MILESTONES_PROGRESS` nằm bên trong gói; nếu Mac đã có tên trùng, đổi tên thư mục mới thành `AQUAVERSE_M2_TRIAL`.
2. Trước khi mở bản mới, dừng website từ **đúng thư mục phiên bản cũ** bằng `bash STOP_AQUAVERSE.command`. Không tắt bừa các tiến trình khác trên cổng 8000.
3. Tại thư mục bản mới, chạy `bash START_AQUAVERSE.command`. Script **tự sao lưu** database demo trong `~/Desktop/AQUAVERSE_DEMO/backups` trước khi khởi động và tạo bảng mới. Không dùng database thật của nông dân để thử.
4. Mở http://127.0.0.1:8000, vào **Mô phỏng**. Chọn lươn, giữ 1.000 con, khối lượng đầu 20 g, mục tiêu 150 g, 90 ngày. Nhấn **Chạy vụ nuôi thử**, quan sát trọng lượng/sinh khối/thức ăn/chi phí thay đổi khi tăng ngày. Dừng tại ngày 30, thử sự kiện giá thức ăn +15% hoặc cho ăn giả định thêm 2 kg, so sánh số tiền khi đến ngày 90; lưu rồi tải lại kịch bản.
5. Mở AquaFarm → một vụ nuôi demo → nhật ký. Thêm một bản ghi **dữ liệu GIẢ**, sau đó chọn **Sửa có lưu lịch sử**, nhập lý do và kiểm tra tổng thay đổi chính xác.
6. Mở Terminal thứ hai ở thư mục bản mới, chạy `bash RUN_BROWSER_QA.command`. Kiểm tra `docs/qa/redesign/results.json` và ảnh thực tế.
7. Chạy kiểm thử backend bằng: `./.venv/bin/python -m pytest -q backend/tests`. Nếu lỗi do thiếu thư viện, chạy `./.venv/bin/python -m pip install -r backend/requirements.txt` trước.

**Nếu không build được frontend, đừng thay thế bản Mốc 1 đang chạy.** Quay về bản cũ bằng lệnh STOP của bản mới rồi START của bản cũ. Database đã được sao lưu nhưng đừng khôi phục tùy tiện khi chưa xác minh bản cần khôi phục.

**Tình trạng:** code đã có và backend test đạt trong môi trường phát triển; React build và Browser QA của phiên bản M2 cần được xác nhận trên Mac. Không triển khai công khai.
