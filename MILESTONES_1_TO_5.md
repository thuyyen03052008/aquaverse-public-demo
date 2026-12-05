# AQUAVERSE — Kế hoạch hoàn thành 5 mốc (đóng phạm vi)

**Nguồn chuẩn hiện tại:** bản `AQUAVERSE_INTEGRATION_PATCH_RC_20261203.zip` cộng với thay đổi đã kiểm chứng trong nhánh/bản làm việc này. **Chưa coi bản GitHub `main` là nguồn chuẩn** cho đến khi so sánh và đồng bộ. Không sử dụng ZIP cũ để ghi đè database mới.

## Mốc 1 — Một bản local chính thức, chạy được, khôi phục được

**Đầu ra:** cùng một frontend/backend, hướng dẫn chạy trên Mac, bộ kiểm thử tự động và báo cáo trình duyệt.

- [x] Chọn baseline nguồn từ bản Integration Patch RC, bảo toàn mã gốc.
- [x] Backend tests và kiểm thử bố cục Farm có thể chạy lại.
- [x] Bổ sung công cụ tạo backup SQLite, kiểm tra integrity/foreign key, thử restore vào file tạm và test lỗi.
- [x] Bổ sung `RUN_MILESTONE1_AUDIT.command` cho QA Mac.
- [ ] Chạy `npm ci` và `npm run build` thành công trên máy có npm registry.
- [ ] Chạy browser QA desktop/mobile thực sự trên bản build mới; lưu ảnh chụp màn hình thật và lỗi.
- [ ] So sánh bản đang chạy trên Mac với bản nguồn này, chọn một bản chính thức, giữ backup và đồng bộ GitHub qua nhánh review.

**Gate:** Mốc 1 chỉ được đánh dấu PASS khi website trên Mac chạy đúng build mới, các thao tác cốt lõi vượt E2E, và database backup/restore trên máy thật đạt.

## Mốc 2 — AquaFarm sử dụng được cho một hộ nuôi lươn

**Hành trình:** tạo trại → định vị → tạo/đổi sơ đồ bể → lập vụ nuôi → ghi thức ăn, môi trường, cân mẫu, hao hụt, chi phí → tra cứu lịch sử.

- [ ] Làm bài nghiệm thu với 20 bể giả và 1 vụ lươn không bùn kéo dài 30 ngày.
- [ ] Kiểm chứng nhập nhanh trên điện thoại, chỉnh/sửa bản ghi, chuyển bể và đồng bộ sau reload.
- [ ] Kiểm chứng GPS bị từ chối, ảnh nền không có EXIF, lỗi mạng và thiết bị màn hình nhỏ.
- [ ] Chặn xóa lịch sử vụ nuôi, đồng thời hỗ trợ lưu trữ khu nuôi.
- [ ] Người dùng thử không cần biết thuật ngữ lập trình vẫn ghi nhật ký được.

**Gate:** 100% luồng chính thực hiện được bằng thao tác thật trên PC và điện thoại, dữ liệu không mất sau tải lại/khởi động lại.

## Mốc 3 — Liên thông AquaFarm / Hồ sơ / AquaSim / AquaMentor

- [ ] Hồ sơ tự tổng hợp đúng các hoạt động nhật ký và PDF hiển thị tiếng Việt chuẩn.
- [ ] Mô phỏng khởi tạo từ dữ liệu bể được chọn nhưng không sửa nhật ký thật.
- [ ] Trợ lý đọc đúng dữ liệu bể/vụ nuôi được phép truy cập.
- [ ] Kiểm tra tính nhất quán dữ liệu sau sửa, lưu trữ, xuất và khởi động lại.
- [ ] E2E đầy đủ từ tạo trại đến PDF trên ít nhất một dữ liệu thử nghiệm riêng.

**Gate:** một bộ dữ liệu duy nhất chạy xuyên bốn mô-đun, không có kết quả giả được trình bày như thực đo.

## Mốc 4 — AI và mô phỏng đáng tin cậy, có giới hạn công khai

- [ ] Xây tập tài liệu có nguồn chính xác theo loài (ưu tiên lươn; cá/tôm sau).
- [ ] RAG có đánh giá truy xuất và trích dẫn; trả lời “không đủ dữ liệu” khi cần.
- [ ] Nếu có LLM API, cấu hình khóa phía backend và bảo vệ dữ liệu trại.
- [ ] Kiểm chứng các công thức biomass/FCR/chi phí/lợi nhuận; công khai các giả định.
- [ ] Chỉ gọi là “dự báo thực nghiệm” khi có dữ liệu kiểm chứng độc lập.

**Gate:** báo cáo đánh giá có bộ câu hỏi, dữ liệu, kết quả kiểm thử và các giới hạn đã kiểm chứng; không chỉ demo hội thoại.

## Mốc 5 — Thử nghiệm người dùng thực tế và bảo đảm vận hành

- [ ] Cấu hình xác thực/phân quyền, sao lưu định kỳ và diễn tập khôi phục có ghi nhận.
- [ ] Ngăn truy cập trái quyền giữa hai tài khoản/trang trại; bảo vệ GPS/ảnh riêng tư.
- [ ] Thử với 1–3 cơ sở nuôi đồng ý tham gia; dùng dữ liệu không nhạy cảm hoặc được cho phép.
- [ ] Ghi lại tác vụ thành công/thất bại, thời gian nhập liệu, lỗi và phản hồi.
- [ ] Sửa lỗi theo mức ảnh hưởng thực tế rồi chạy regression tests.
- [ ] Không mở thương mại khi còn lỗi nghiêm trọng hoặc AI đưa ra chỉ dẫn chưa được kiểm soát.

**Gate:** có bằng chứng vận hành thực tế, báo cáo lỗi, phương án sao lưu và quyết định release dựa trên kết quả nghiệm thu.

## Quy tắc xuyên suốt

1. Không phát triển thêm phân hệ ngoài AquaFarm, AquaSim, AquaMentor, Hồ sơ.
2. Không “đóng dấu hoàn thành” cho việc mới có API mà giao diện chưa thao tác được.
3. Không chạy E2E ghi dữ liệu lên database thật của người nuôi.
4. Mọi bản cập nhật phải giữ lại dữ liệu, có bản backup và khả năng quay lại.
5. Công bố rõ phần nào đã test ở đây, phần nào chỉ có thể test trên Mac hoặc trên trại thực tế.
