# AQUAVERSE — Mốc 2: Bản ứng viên nghiệm thu (05/12/2026)

**Trạng thái:** Bản mã nguồn đã được cập nhật và kiểm thử backend. **CHƯA chính thức nghiệm thu Mốc 2 trên Mac** cho đến khi browser QA của bản này và Safari thực tế đạt. Không phải bản production, không khuyến nghị dữ liệu nông dân thật.

## Cải tiến so với bản AQUAVERSE_M2_AQUAFARM_GAME_DEV_20261205

1. AquaFarm: Không cho mở hai vụ nuôi đang hoạt động trên cùng một bể (cả hai loại API). Khi hoàn tất vụ cũ, có thể mở vụ mới. Lịch sử vụ cũ vẫn lưu.
2. Nhật ký: Màn hình cho phép **Xem lịch sử sửa**, hiển thị trường được sửa theo tên tiếng Việt, giá trị trước/sau và lý do; kiểm thử tài khoản khác không thể truy cập lịch sử của trại không sở hữu.
3. AquaFarm: Mặc định khởi tạo sơ đồ **bể nuôi lươn không bùn** thay vì lồng bè, nhưng vẫn có thể chọn ao đất/lồng bè.
4. AquaSim: Một mốc tăng trưởng tham chiếu riêng (`reference_duration_days`). Ví dụ giả định 20 g ban đầu → 150 g vào ngày 90, khi thay thời gian chạy thành 120 ngày thì đường tăng trưởng và chi phí tiếp tục diễn tiến, **không kết thúc ở 150 g một cách vô lý**. Đây là nội suy của giả định, không phải dự báo sinh học.
5. AquaSim: So sánh hai kịch bản theo ngày, sinh khối, thức ăn, chi phí, doanh thu và chênh lệch thu–chi; đồ thị chỉ hiện tới ngày đã mô phỏng, có vạch đánh dấu ngày hiện tại.
6. Dữ liệu Farm vào AquaSim: Trả về trọng lượng cân mẫu mới nhất dưới dạng **quan sát tách biệt**, không tự coi là mục tiêu tăng trưởng mới.
7. QA: Thêm bài kiểm thử mới về 90/120 ngày, quyền dữ liệu, vụ nuôi chồng lấp và khối lượng cân mẫu. **100/100 bài test backend đạt trong môi trường dựng bản này.**
8. Mac QA: Bổ sung `RUN_M2_ACCEPTANCE.command`: chạy riêng trên `127.0.0.1:8001`, tạo database tạm độc lập và xóa database tạm sau kiểm thử. **Không động tới website 8000 và không sửa ~/Desktop/AQUAVERSE_DEMO.** QA chạy cả bài browser hiện có và bài mới cho Mốc 2.

## Làm gì trên Mac?

### Bước A — Nghiệm thu KHÔNG đụng bản Mốc 1

Giải nén ZIP mới vào `~/Downloads/AQUAVERSE_M2_RELEASE`, mở Terminal và chạy:

```bash
cd ~/Downloads/AQUAVERSE_M2_RELEASE
bash RUN_M2_ACCEPTANCE.command
```

- Script dùng môi trường Python riêng `.venv` trong bản M2.
- Script sẽ tự cài dependencies bằng `pip` và `npm ci` nếu thiếu; lần đầu cần mạng.
- Script kiểm tra backend, React build, lint, Farm layout, và browser trên Chrome (Chromium) với **database tạm**.
- Mã nguồn Mốc 1 ở Downloads và database demo cũ không bị thay thế.

Kết quả tạo ra:

- `docs/qa/m2/LOCAL_M2_READINESS.md`
- `docs/qa/m2/LOCAL_M2_READINESS.log`
- `docs/qa/m2/results.json`
- `docs/qa/redesign/results.json`
- Ảnh chụp từ trình duyệt tại `docs/qa/m2/`.

**Nếu FAIL, gửi file log + results.json để sửa đúng lỗi.** Không bỏ qua lỗi hoặc mặc định đã hoàn thành.

### Bước B — Chỉ sau khi QA PASS, kiểm tra Safari bằng dữ liệu DEMO

Dừng máy chủ Mốc 1 bằng STOP của thư mục cũ, sau đó chạy bản M2 mới:

```bash
cd ~/Downloads/AQUAVERSE_MILESTONES_PROGRESS
bash STOP_AQUAVERSE.command
cd ~/Downloads/AQUAVERSE_M2_RELEASE
bash START_AQUAVERSE.command
```

Mở `http://127.0.0.1:8000` trong Safari, thực hiện thử với trại giả lập:

- [ ] AquaFarm: tạo 4×5 bể lươn, đổi vị trí, tải lại vẫn giữ sơ đồ.
- [ ] AquaFarm: tạo vụ, ghi thức ăn, đo nước, cân mẫu, chi phí, sửa một bản ghi có lý do; mở được lịch sử sửa.
- [ ] AquaFarm: không thể tạo vụ hoạt động thứ hai trên cùng bể; dữ liệu nhật ký trước đó vẫn tồn tại.
- [ ] AquaSim: chạy ngày 0→30→90→120; sinh vật minh họa và chỉ số đổi, nút Pause/Resume/Reset hoạt động.
- [ ] AquaSim: giá thức ăn thay đổi chi phí, **không tự tăng sinh khối**; lưu, mở lại và so sánh 2 kịch bản.
- [ ] Hồ sơ: có nhật ký, PDF tải được, không có dữ liệu giả định bị nhập thành quan sát thật.
- [ ] AquaMentor: truy xuất câu trả lời với nguồn và không tự đưa ra chẩn đoán chắc chắn.

### Lưu ý khoa học, bảo mật

- AquaSim dùng **giả định tuyến tính do người dùng tự nhập**, KHÔNG phải mô hình sinh trưởng đã hiệu chuẩn cho lươn, cá, tôm. Chưa đủ căn cứ dự báo thức ăn hoặc lợi nhuận thực tế.
- Sơ đồ bản đồ không thay thế phép đo thực địa hoặc georeferencing drone chuyên dụng.
- No-login demo chỉ chạy local và/hoặc môi trường test được giới hạn; không đưa cơ sở dữ liệu thật lên Internet.
- Selenium/Playwright Chromium chạy được KHÔNG tự động chứng minh Safari hoạt động tốt; phần này phải kiểm tra trực tiếp trên Mac.
- Google Maps chính thức chưa được tích hợp nếu thiếu credentials; bản đồ hiện dùng dữ liệu OSM.

## Khi nào được coi là Mốc 2 hoàn thành?

**Chỉ khi** các bài kiểm tra tự động trên Mac không FAIL và quy trình Safari thủ công nêu trên đạt. Một dòng `100 passed` của backend không phải bằng chứng kiểm thử trình duyệt hoặc độ tin cậy khoa học.
