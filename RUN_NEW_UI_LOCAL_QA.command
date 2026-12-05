#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PORT=8001
if [[ "$(uname -s)" != "Darwin" ]]; then echo "Chỉ chạy thử trên macOS."; exit 1; fi
for dep in python3 node npm curl lsof; do command -v "$dep" >/dev/null || { echo "Thiếu $dep"; exit 1; }; done
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Cổng $PORT đã được sử dụng. Không tự tắt hoặc thay thế tiến trình khác."; exit 1
fi
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then python3 -m venv "$ROOT/.venv"; fi
"$ROOT/.venv/bin/python" -m pip install -q -r "$ROOT/backend/requirements.txt"
if [[ ! -x "$ROOT/frontend/node_modules/.bin/vite" ]]; then
  echo "Cài npm dependency cho frontend mới (cần Internet)..."
  npm install --prefix "$ROOT/frontend" --no-audit --no-fund
fi
# Vite 8 and TS; a failed build stops before creating or connecting to a database.
echo "Build frontend UI mới..."
VITE_AQUAVERSE_CONNECTED_DEFAULT=true npm run build --prefix "$ROOT/frontend"
QA_DIR="$(mktemp -d "${TMPDIR:-/tmp}/aquaverse_new_ui_qa.XXXXXXXX")"
PID=''
cleanup(){
  if [[ -n "$PID" ]]; then kill "$PID" 2>/dev/null || true; wait "$PID" 2>/dev/null || true; fi
  case "$QA_DIR" in "${TMPDIR:-/tmp}"/aquaverse_new_ui_qa.*) rm -rf -- "$QA_DIR";; *) echo "Bỏ qua xóa thư mục QA do đường dẫn bất thường";; esac
}
trap cleanup EXIT INT TERM
export AQUAVERSE_DATABASE_URL="sqlite:///$QA_DIR/m3_browser_test.sqlite3"
export AQUAVERSE_BROWSER_QA_DB_DIR="$QA_DIR"
export AQUAVERSE_BROWSER_QA=1
export AQUAVERSE_PUBLIC_DEMO=1
export AQUAVERSE_PUBLIC_ORIGIN="http://127.0.0.1:$PORT"
export AQUAVERSE_DEMO_AUTOLOGIN=0
unset OPENAI_API_KEY
"$ROOT/.venv/bin/uvicorn" app.main:app --app-dir "$ROOT/backend" --host 127.0.0.1 --port "$PORT" &
PID=$!
READY=0
for i in {1..30}; do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null; then READY=1; break; fi
  if ! kill -0 "$PID" 2>/dev/null; then break; fi
  sleep 1
done
if [[ "$READY" -ne 1 ]]; then echo "Không thể khởi động QA API."; exit 1; fi
echo "=================================================="
echo "AQUAVERSE UI MỚI - BẢN THỬ NGHIỆM TÁCH BIỆT"
echo "Trang: http://127.0.0.1:$PORT"
echo "Dữ liệu: SQLite TẠM, không phải database AQUAVERSE cũ."
echo "Trong web: chọn Connected, rồi nhấn Demo Session."
echo "Không dùng để lưu dữ liệu sản xuất thật."
echo "Nhấn Ctrl+C trong Terminal để kết thúc và xóa DB thử nghiệm."
echo "=================================================="
open "http://127.0.0.1:$PORT"
wait "$PID"
