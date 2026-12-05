# AQUAVERSE — Mốc 3: Tích hợp bốn phân hệ (Development Release Candidate)

Ngày lập bản nguồn: 05/12/2026.

## 1. Kết quả lập trình trong bản này

- **AquaFarm → mọi phân hệ:** Thêm `GET /api/integration/cycles/{cycle_id}` trả về cùng một ngữ cảnh trang trại, khu nuôi, vụ nuôi và nguồn dữ liệu quan sát; kiểm tra chủ sở hữu tại backend. Giao diện khôi phục vụ nuôi đã chọn khi mở trực tiếp các trang `/sim?cycle=...`, `/mentor?cycle=...`, `/profile?cycle=...`.
- **AquaFarm tổng hợp:** `GET /api/integration/farms/{farm_id}/overview` đếm khu/vụ nuôi và tổng hợp đúng các khoản đã ghi. Hiển thị bảng nhỏ ngay trong AquaFarm; không suy đoán dữ liệu chưa có.
- **AquaFarm → AquaSim:** Từ bể đang chọn có nút “Mô phỏng phương án”. AquaSim tự lấy số lượng thả và trọng lượng ban đầu khi nhận ngữ cảnh hợp lệ. Phần thông tin nguồn ghi nhận thức ăn, chi phí và cân mẫu được hiển thị **tách biệt** với giả định tương lai.
- **Lưu kịch bản:** Mỗi kịch bản mới được lưu thêm `farm_source_snapshot` (chụp dữ liệu nguồn tại lúc tạo) và `model_version` trong `input_json`; không thay thế hoặc sửa cấu trúc cơ sở dữ liệu cũ. Sửa nhật ký sau này không âm thầm thay bản chụp trong kịch bản đã lưu.
- **AquaSim → AquaMentor:** Trợ lý so sánh **hai kịch bản thực sự đã lưu và thuộc đúng vụ nuôi của tài khoản** bằng số liệu tính toán đã lưu, không gửi kết quả này vào mô hình ngôn ngữ. Nếu chưa có hai kịch bản sẽ thông báo không đủ dữ liệu, không tạo kết quả giả.
- **AquaFarm → Hồ sơ:** `GET /api/integration/cycles/{cycle_id}/consistency` đối chiếu tổng thức ăn và chi phí giữa các dịch vụ tính toán hiện có. Hồ sơ chuyển sang lấy danh sách các vụ nuôi của tài khoản bằng API thống nhất `/api/integration/owned-cycles`, tránh tải lần lượt qua từng trang trại/khu nuôi.
- **Phân quyền:** Kiểm thử tài khoản khác không thể lấy ngữ cảnh, danh sách vụ nuôi, tổng hợp trại hoặc kết quả mô phỏng riêng tư. Kết quả mô phỏng không ghi đè nhật ký thật.

## 2. Kiểm thử đã chạy trong môi trường phát triển

- `python -m pytest -q backend/tests` — **107 passed**.
- Parse cú pháp TypeScript/TSX bằng TypeScript compiler API — 23 tệp, 0 lỗi cú pháp.
- `bash -n RUN_M3_ACCEPTANCE.command` — đạt.
- `python -m py_compile` với các tệp Python mới — đạt.
- `npm ci --offline` — **KHÔNG ĐẠT** do bộ nhớ đệm npm thiếu Vite 8.3.6; `npm view vite` không liên lạc được registry vì lỗi DNS. Vì vậy **chưa xác nhận TypeScript type-check/Vite build**, chưa chạy browser QA mới trong môi trường này.

**Không đánh đồng kiểm tra cú pháp TypeScript với TypeScript type checking hoặc production build.**

## 3. Cách nghiệm thu trên Mac — an toàn với dữ liệu cũ

1. Giữ nguyên toàn bộ thư mục AQUAVERSE Mốc 1/2 và database cũ. **Không chép đè** thư mục cũ.
2. Giải nén gói M3 thành `~/Downloads/AQUAVERSE_M3_RELEASE`.
3. Mở Terminal:

```bash
cd ~/Downloads/AQUAVERSE_M3_RELEASE
bash RUN_M3_ACCEPTANCE.command
```

4. Quy trình tự tạo **SQLite tạm** và khởi động backend trên `127.0.0.1:8001`; không sử dụng cổng 8000 của bản cũ. Nó thử backend, farm layout, React build, lint và browser QA M3, rồi tự dừng máy chủ thử nghiệm và xóa SQLite tạm.
5. Gửi lại:

- `docs/qa/m3/LOCAL_M3_READINESS.md`
- `docs/qa/m3/results.json` (nếu script chạy được đến browser)
- `docs/qa/m3/LOCAL_M3_READINESS.log` nếu có lỗi

Lưu ý: các file QA có thể chứa tên trại demo, không chứa mật khẩu hoặc khóa API; nên kiểm tra trước khi chia sẻ. Trường hợp cổng 8001 đang bận, script sẽ **từ chối khởi động**, không tự đóng tiến trình khác.

## 4. Hạn chế còn tồn tại

- Chưa nghiệm thu frontend M3 trên Safari/Chromium/điện thoại thực tế; chưa công nhận Mốc 3 hoàn thành chính thức.
- React lint lịch sử có cảnh báo về `useEffect`/state; phần UX và hiệu năng trong browser chưa kiểm chứng lần này.
- AquaMentor vẫn ưu tiên tri thức lươn đã duyệt. Nâng cấp sâu RAG đa loài cần Mốc 4.
- AquaSim vẫn là tính toán tình huống theo giả định; chưa phải mô hình sinh học được hiệu chuẩn thực địa.
- `owned-cycles` giới hạn 500 vụ/lần. Cần pagination thực thụ nếu triển khai cho đơn vị có lượng dữ liệu rất lớn.
- Chưa kiểm toán bảo mật production, chưa thử nghiệm với nông dân thật. Không sử dụng làm công cụ quyết định điều trị hoặc ra quyết định kinh tế tự động.
- Không thay đổi repository GitHub hoặc dữ liệu trên Mac; bản M3 chỉ nằm trong gói bàn giao của lần làm việc này.

**Trạng thái: Development Release Candidate, chờ build & browser acceptance trên Mac.**
