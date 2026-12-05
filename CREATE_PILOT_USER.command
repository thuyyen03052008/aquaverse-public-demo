#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PILOT_DIR="$HOME/Documents/AQUAVERSE_PILOT"
DB="$PILOT_DIR/aquaverse_pilot.sqlite3"
[[ "$(uname -s)" = Darwin ]] || { echo 'Chỉ hỗ trợ macOS.'; exit 1; }
command -v python3 >/dev/null || { echo 'Cần Python 3.10+'; exit 1; }
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then python3 -m venv "$ROOT/.venv"; fi
"$ROOT/.venv/bin/python" -m pip install -q -r "$ROOT/backend/requirements.txt"
mkdir -p "$PILOT_DIR"
chmod 700 "$PILOT_DIR"
echo "TẠO TÀI KHOẢN RIÊNG CHO PILOT (không dùng tài khoản demo)"
echo "Database: $DB"
read -r -p 'Email: ' EMAIL
read -r -p 'Tên hiển thị: ' DISPLAY_NAME
[[ -n "$EMAIL" && -n "$DISPLAY_NAME" ]] || { echo 'Thiếu email hoặc tên.'; exit 1; }
"$ROOT/.venv/bin/python" "$ROOT/tools/create_local_user.py" --database "$DB" --email "$EMAIL" --display-name "$DISPLAY_NAME"
echo 'Đã tạo tài khoản. Chạy START_AQUAVERSE_PILOT.command để mở website.'
