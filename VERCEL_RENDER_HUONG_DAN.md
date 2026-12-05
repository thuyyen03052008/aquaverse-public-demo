# AQUAVERSE — bản sẵn sàng kết nối Vercel + Render (demo Ngày hội Kỹ thuật)

## Tình trạng
Đây **chưa phải URL đã được triển khai**. Gói này chứa mã nguồn và cấu hình triển khai, không có thông tin đăng nhập Vercel/GitHub/Render. Không có database trên Mac và không có API key.

## Vì sao cần 2 dịch vụ?
- **Vercel:** React + Vite frontend (Mekong Living World). 
- **Render:** FastAPI backend. Vercel rewrite proxy các request `/api/*` qua Render. Nếu chưa có backend đúng phiên bản, 4 phân hệ không thể hoạt động thực sự.

## Các bước
1. Dùng `PUSH_GITHUB_NEW_BRANCH.command` trên Mac để đưa bản đầy đủ lên **nhánh mới**, không ghi đè nhánh `main` hiện hữu. Cần GitHub authentication của chủ tài khoản.
2. Tạo một **Render Web Service** từ nhánh mới; Docker runtime, Dockerfile nằm ở root; chỉ dùng demo không chứa dữ liệu thật. Chờ `https://...onrender.com/api/health` trả JSON status ok, và `/openapi.json` có Serious Game routes.
3. Sau khi backend lên, chạy `DEPLOY_VERCEL_FRONTEND.command` trên Mac. Nhập URL Render của backend. Script xác thực API, viết `frontend/vercel.json` và chạy Vercel CLI, có thể cần login tài khoản Vercel.
4. Vercel CLI sẽ tạo link `https://....vercel.app`. Trên Render, đặt `AQUAVERSE_PUBLIC_ORIGIN` bằng **chính xác** URL origin đó, không có dấu `/` cuối. Redeploy backend. Backend vẫn yêu cầu secure cookie và Origin hợp lệ.
5. Trên link Vercel: xác nhận Connected Mode, demo-session, AquaFarm, AquaSim, AquaMentor, Passport và tải PDF. Cần thử thiết bị thật và mạng ngoài trước ngày trưng bày.

## Giới hạn và an toàn
- Chế độ public demo này dùng database `/tmp` **KHÔNG bền vững**. Dữ liệu khách thử có thể bị mất khi host restart hoặc redeploy.
- **KHÔNG** sử dụng cho người nuôi lưu thông tin thật, không nhập mật khẩu pilot hoặc thông tin nhạy cảm.
- **KHÔNG** dùng pilot SQLite trên Mac như cloud production, không expose port 8010.
- Vercel frontend có thể build thành công nhưng API không hoạt động nếu backend chưa lên, sai phiên bản, origin chưa đặt đúng, hoặc cookie bị trình duyệt chặn; không được gọi là triển khai thành công khi chưa test cả 4 phân hệ.
- Để vận hành sản xuất, cần persistent database PostgreSQL, uploads storage, backups, secrets, security review và data migrations đã kiểm chứng. Đó là quy trình khác với demo sự kiện.

## Trợ giúp
- Nếu chỉ muốn **1 URL chạy được đầy đủ ngay** cho sự kiện, có thể bỏ qua Vercel và deploy toàn bộ Docker trên Render: backend sẽ serve chính frontend qua cùng origin. Vercel là tùy chọn nếu muốn domain `.vercel.app`.
- Trong ChatGPT: kết nối ứng dụng Vercel để hỗ trợ deploy bằng tích hợp, hoặc chạy CLI trên Mac theo hướng dẫn trên.
