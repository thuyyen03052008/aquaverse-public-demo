# AQUAVERSE — Một bản nguồn tích hợp cho 5 mốc

Đây là **bản nguồn phát triển cuối của lượt triển khai**, kế thừa M3. Chưa phải sản phẩm đã nghiệm thu thực địa hoặc triển khai công khai.

## Chạy kiểm thử trên Mac trước khi sử dụng

1. Giải nén thành `~/Downloads/AQUAVERSE_FINAL_5M_RELEASE` (giữ nguyên các bản cũ).
2. Mở Terminal:

```bash
cd ~/Downloads/AQUAVERSE_FINAL_5M_RELEASE
bash RUN_FINAL_ACCEPTANCE.command
```

Script này sử dụng database tạm, cổng `127.0.0.1:8001`, kiểm tra backend, Node, React build, Chromium và WebKit. Nó không đọc/xóa dữ liệu thực đang dùng tại `~/Desktop/AQUAVERSE_DEMO`.

3. Xem báo cáo `docs/qa/final/FINAL_LOCAL_ACCEPTANCE.md` và các kết quả trình duyệt cùng thư mục. **WebKit tự động không thay thế kiểm tra Safari thực tế.**

## Lưu ý kỹ thuật

- 4 phân hệ: AquaFarm, AquaSim, AquaMentor, Hồ sơ. Không tạo thêm sản phẩm con.
- Đã thêm đối chiếu nguồn kiến thức tôm thẻ/cá tra có giới hạn, không khẳng định quy trình nuôi khoa học đã hiệu chuẩn.
- Gói không chứa database, API key, mật khẩu hay lịch sử của người dùng.
- Các quyết định/giá trong AquaSim là tình huống giả định, không phải tư vấn đầu tư hoặc dự báo chắc chắn.
- Chưa đồng bộ lên GitHub `main` hoặc cài trực tiếp vào Mac.

## Các tài liệu trọng yếu

- `docs/final/FINAL_READINESS_VI.md`: những gì đã đạt / chưa kiểm chứng.
- `docs/science/SCIENTIFIC_VALIDATION_GATES_VI.md`: nguồn, công thức và giới hạn khoa học.
- `docs/pilot/`: hướng dẫn người nuôi, quy trình thử nghiệm và phiếu phản hồi.
- `backend/knowledge/other_species_sources.json`: tóm tắt FAO cho cá tra và tôm thẻ.
- `backend/knowledge/evaluation_cases.json`: tình huống kiểm thử RAG offline.
- `.env.example`: cấu hình an toàn mặc định, **không** chứa khóa thật.

**Phân loại hiện tại: academic demonstration source candidate, pending final Mac acceptance.**

## Chế độ tài khoản riêng (chưa chứng nhận triển khai công khai)

Frontend có màn hình email/mật khẩu khi máy chủ tắt chế độ demo. Backend có giới hạn thử sai mật khẩu theo một tiến trình và kiểm soát chủ sở hữu. Quản trị viên thử nghiệm có thể tạo tài khoản bằng `tools/create_local_user.py` trên **database riêng nằm ngoài thư mục source** (mật khẩu nhập kín qua Terminal). Với database đã tồn tại, script sao lưu và kiểm tra khôi phục trước khi tạo tài khoản. **Không mở server ra Internet chỉ vì đã có màn hình đăng nhập**; cần HTTPS, reverse-proxy rate limits, quản trị nhiều worker, kiểm toán bảo mật và chính sách dữ liệu.
