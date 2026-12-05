# AQUAVERSE — Trạng thái pilot thực tế

**Sẵn sàng tiến hành kiểm thử kỹ thuật local, CHƯA có bằng chứng sẵn sàng chạy sản xuất độc lập.**

- Local QA: port 8001, dữ liệu tạm, visitor account riêng, không dùng dữ liệu thật.
- Local pilot: port 8010 chỉ localhost, mật khẩu riêng, SQLite đặt tại `~/Documents/AQUAVERSE_PILOT/`; database giữ sau shutdown; kiểm tra backup/restore trước startup.
- Bản cũ: port 8000, database `~/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3`, **không bị ghi đè**.
- Cần đảm bảo ổ cứng được sao lưu ngoại tuyến, và một người nuôi vận hành song song với sổ ghi chép gốc để so sánh.
- Chỉ dùng AquaFarm như công cụ ghi nhận; kết quả AquaSim, AquaMentor là tham khảo và có giới hạn.
- Đừng mở port 8010 ra mạng cục bộ hoặc Internet mà không xây dựng HTTPS, bảo vệ hệ thống, backup/monitoring tốt hơn.

Các hoạt động chưa thực hiện: kiểm thử trên Mac (frontend build, Chromium+WebKit), Safari native, mobile thật, pilot hộ nuôi, đánh giá mô hình sinh học. Không được coi các mục này PASS.
