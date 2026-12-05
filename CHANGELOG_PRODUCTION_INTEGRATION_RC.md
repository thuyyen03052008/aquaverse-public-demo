# AQUAVERSE — Thay đổi của bản tích hợp mới (2026-12-05)

- Không thay đổi UI/UX Mekong Living World / AQUI đã được chốt.
- Kết nối AquaSim Connected Mode qua Serious Game API thực, hỗ trợ timeline, feed, price events, save/reopen scenario và so sánh.
- Thêm metadata kịch bản vào danh sách API có kiểm tra chủ sở hữu và test.
- Đồng bộ AquaMentor so sánh kịch bản từ farm-scoped IDs; reset chat khi đổi tài khoản.
- Cải thiện xử lý hết phiên và ngăn xem report giả khi backend chưa trả kết quả.
- Xử lý xung đột dependency `esbuild` với Vite8, thêm bước `tsc --noEmit` vào build.
- Tạo pilot local port 8010 với private password, SQLite riêng, backup trước startup, không phá ứng dụng cũ.
- Thêm bộ nghiệm thu Mac mới (frontend + backend + Chromium + WebKit) trên SQLite tạm.
- Backend pytest 117/117 PASS; full React npm build/QA Mac chưa được thực thi trong sandbox.
