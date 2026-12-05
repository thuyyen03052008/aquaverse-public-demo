# AQUAVERSE — Đánh giá an toàn: bản RC

**Đã có:** auth phiên bằng cookie HTTP-only, CSRF token trong bộ nhớ React, quyền sở hữu farm/cycle/scenario, bảo vệ truy cập kịch bản backend có tests, cookie secure trên HTTPS khi cài env, giới hạn tài khoản demo, đăng nhập password cho pilot. App pilot chỉ bind loopback 127.0.0.1 và self-signup/public demo bị tắt.

**Chưa kiểm chứng để triển khai công khai:** penetration test độc lập, CSP/hardening header, reverse proxy HTTPS, WAF/edge rate limiting phân tán, file storage bền vững có backup, GDPR/Vietnam data privacy compliance assessment, rotate secrets, alerting, audit logs toàn hệ thống, multi-worker load, PostgreSQL migrations, account recovery, dữ liệu thật giữa hai thiết bị.

**Quy tắc:** Không dùng script QA `PUBLIC_DEMO=1` cho database thật. Không đổi `--host 127.0.0.1` của pilot thành 0.0.0.0. Không upload `.env`, dữ liệu farm, chat log hoặc mật khẩu lên bên thứ ba. Không công khai link API chưa bảo vệ.
