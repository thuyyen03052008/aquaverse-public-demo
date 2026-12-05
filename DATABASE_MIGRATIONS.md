# AQUAVERSE — Cơ sở dữ liệu và chuyển đổi

Source backend: `backend/app/db.py`. Hiện có `schema_migrations` với hai bản migration cộng thêm (legacy `farming_units.water_environment`, `farming_units.is_archived`, `production_cycles.status/version`) và SQLAlchemy `Base.metadata.create_all()` cho bảng mới. Đây **không phải hệ thống di trú độc lập đầy đủ kiểu Alembic**.

Cơ sở dữ liệu pilot được lưu ở ngoài mã nguồn tại `~/Documents/AQUAVERSE_PILOT/aquaverse_pilot.sqlite3`. Script xác minh SQLite backup và restore trước khi chạy backend, không ghi đè dữ liệu demo cũ. Gói RC loại trừ SQLite dữ liệu cá nhân.

**Chưa đủ cho hosted multi-user production:** lộ trình di trú PostgreSQL, rollback xuyên phiên bản, lịch backup phân tán, point-in-time recovery và kiểm thử migration dữ liệu thật phải được xây dựng và kiểm thử riêng. Không gọi các hạng mục chưa làm là PASS.
