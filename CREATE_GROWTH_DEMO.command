#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
if [[ "$(uname -s)" != "Darwin" ]]; then echo "Script này dành cho Mac."; exit 1; fi
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then
  echo "Hãy chạy START_AQUAVERSE.command trước để cài Python và mở server."; exit 1
fi
DB="$HOME/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3"
if [[ ! -f "$DB" ]]; then echo "Không thấy cơ sở dữ liệu local tại $DB"; exit 1; fi
printf '%s\n' 'Lệnh này sẽ TẠO RIÊNG 1 trại dữ liệu giả lập và 6 lần cân mẫu.' \
   'Không ghi đè dữ liệu nuôi hiện có. Dữ liệu chỉ để trình diễn phần mềm.'
read -r -p 'Bạn muốn tạo trại GIẢ LẬP? Nhập YES để tiếp tục: ' CONFIRM
if [[ "$CONFIRM" != "YES" ]]; then echo 'Đã hủy, không thay đổi dữ liệu.'; exit 0; fi
export AQUAVERSE_DEMO_AUTOLOGIN=1
export AQUAVERSE_PUBLIC_DEMO=0
export AQUAVERSE_DATABASE_URL="sqlite:////${DB#/}"
(cd "$ROOT/backend" && "$ROOT/.venv/bin/python" seed_growth_demo_v23.py)
echo 'Mở hoặc tải lại AQUAVERSE và chọn trại có nhãn [GIẢ LẬP] để xem mô hình.'
