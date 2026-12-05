#!/bin/bash
set -euo pipefail
ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
DB_FILE="$HOME/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3"
if [[ "$(uname -s)" != 'Darwin' ]]; then echo 'Script chỉ dành cho macOS'; exit 1; fi
if [[ ! -f "$DB_FILE" || ! -x "$ROOT_DIR/.venv/bin/python" ]]; then echo 'Chưa khởi động AQUAVERSE. Chạy START_AQUAVERSE.command trước.'; exit 1; fi
echo 'Tạo 3 trại [GIẢ LẬP] LƯƠN / CÁ / TÔM. Không xóa dữ liệu hiện có.'
read -r -p 'Nhập YES để xác nhận: ' agree
if [[ "$agree" != 'YES' ]]; then echo 'Đã hủy.'; exit 0; fi
export AQUAVERSE_DATABASE_URL="sqlite:////${DB_FILE#/}"
export AQUAVERSE_DEMO_AUTOLOGIN=1
export AQUAVERSE_PUBLIC_DEMO=0
(cd "$ROOT_DIR/backend" && "$ROOT_DIR/.venv/bin/python" seed_final_showcase.py)
echo 'Quay lại trình duyệt và nhấn Tải lại để xem các trại giả lập.'
