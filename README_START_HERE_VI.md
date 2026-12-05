# AQUAVERSE — Mekong Living World · Bản tích hợp kỹ thuật RC

**Không phải sản phẩm đã được nghiệm thu triển khai công khai.** Bản này bảo toàn giao diện Google AI Studio đã được chốt, và cải tiến việc kết nối với FastAPI/Serious Game. Mã nguồn sử dụng trên Mac, không cần đưa database của bạn lên bất kỳ dịch vụ nào.

## 1. Nghiệm thu kỹ thuật trước (không sửa dữ liệu cũ)

Giải nén thư mục `AQUAVERSE_PRODUCTION_INTEGRATION_RC` vào `~/Downloads`, rồi trong Terminal:

```bash
cd ~/Downloads/AQUAVERSE_PRODUCTION_INTEGRATION_RC
bash RUN_PRODUCTION_ACCEPTANCE.command
```

Chương trình tạo database SQLite **tạm** và chạy thử tại `http://127.0.0.1:8001`, tự xóa database QA khi kết thúc; không động tới ứng dụng cũ cổng 8000 và không sửa `~/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3`.

Đọc `docs/qa/production/LOCAL_ACCEPTANCE.md` (được tạo trên Mac). Chỉ coi nghiệm thu tự động đạt khi tất cả bài kiểm tra thực sự PASS. Các bài kiểm tra riêng về Safari thật, thiết bị di động thật, và thử nghiệm trang trại vẫn phải làm bổ sung.

**Trường hợp port 8001 đang được dùng:** đóng phiên QA cũ bằng `Ctrl+C` trong Terminal đang chạy nó. Script không tự kill tiến trình lạ.

## 2. Chạy pilot local giữ dữ liệu lâu dài (sau khi nghiệm thu đạt)

Tạo tài khoản riêng lần đầu:

```bash
bash CREATE_PILOT_USER.command
```

Nhập email, tên và mật khẩu (tối thiểu 12 ký tự; Terminal ẩn mật khẩu). Sau đó:

```bash
bash START_AQUAVERSE_PILOT.command
```

Mở `http://127.0.0.1:8010` nếu Safari chưa tự mở; đăng nhập bằng tài khoản vừa tạo. Không sử dụng nút demo, vì demo bị tắt trong pilot.

Database pilot nằm ở `~/Documents/AQUAVERSE_PILOT/aquaverse_pilot.sqlite3`, nằm ngoài thư mục mã nguồn. Script khởi động kiểm tra backup/restore trước khi backend có thể cập nhật dữ liệu. Dừng máy chủ mà **không xóa database** bằng:

```bash
bash STOP_AQUAVERSE_PILOT.command
```

**Lưu ý:** Pilot local vẫn cần đối chiếu sổ ghi chép ngoài trại và sao lưu ra thiết bị an toàn khác. Không dùng AI/mô phỏng để tự quyết định thuốc, thay nước hoặc ngày thu hoạch khi chưa có kiểm chứng chuyên môn. Không mở cổng 8010 ra Internet.

## 3. Điều đã được xác minh trong sandbox

- Backend pytest: **117/117 PASS** (gồm các bài mới cho kịch bản Serious Game, thao tác cho ăn, biến động giá và phân quyền kịch bản).
- Cú pháp TypeScript/TSX: kiểm tra chuyển mã thành công; **chưa phải full TypeScript typecheck**.
- Script bash: qua `bash -n`; chưa xác nhận chạy trên Mac thật.
- `npm install`, React production build, thử Chrome/WebKit với frontend mới: **CHƯA XÁC MINH** trong sandbox do thiếu npm dependencies và môi trường Mac; phải chạy lệnh ở bước 1.

## 4. Ranh giới sản phẩm

- AquaFarm: nhật ký thật, bản đồ và hồ sơ theo quyền truy cập; cần nghiệm thu end-to-end với dữ liệu thật.
- AquaSim: kịch bản giả định, **không phải** dự báo sinh học đã hiệu chuẩn.
- AquaMentor: hướng dẫn có nguồn/khả năng từ chối; không thay thế chuyên gia nuôi thủy sản.
- Passport: lịch sử nội bộ, không phải chứng nhận chất lượng của cơ quan quản lý.
- Bản RC **chưa đủ điều kiện để publish công khai**, cấu hình pilot chỉ chạy loopback trên một Mac.

Chi tiết: `QA_FINAL_REPORT.md`, `API_INTEGRATION_REPORT.md`, `PILOT_READINESS.md`, `SECURITY_REVIEW.md`, `DATABASE_MIGRATIONS.md`.
