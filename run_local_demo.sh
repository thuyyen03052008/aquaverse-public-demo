#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PYTHON_BIN="${PYTHON_BIN:-python3}"
VENV_DIR="$ROOT_DIR/.venv"

if [[ ! -x "$VENV_DIR/bin/python" ]]; then
  "$PYTHON_BIN" -m venv "$VENV_DIR"
  "$VENV_DIR/bin/python" -m pip install -q -r "$ROOT_DIR/backend/requirements.txt"
fi
if ! "$VENV_DIR/bin/python" -c 'import fastapi, sqlalchemy' >/dev/null 2>&1; then
  "$VENV_DIR/bin/python" -m pip install -q -r "$ROOT_DIR/backend/requirements.txt"
fi
if [[ ! -d "$ROOT_DIR/frontend/node_modules" ]]; then
  npm ci --prefix "$ROOT_DIR/frontend" --no-audit --no-fund
fi

export AQUAVERSE_DEMO_AUTOLOGIN=1
export AQUAVERSE_DATABASE_URL="sqlite:////${HOME#/}/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3"
mkdir -p "$HOME/Desktop/AQUAVERSE_DEMO"

(
  cd "$ROOT_DIR/backend"
  "$VENV_DIR/bin/python" seed_local_demo.py
  exec "$VENV_DIR/bin/uvicorn" app.main:app --host 127.0.0.1 --port 8000 --reload
) &
API_PID=$!
cleanup() {
  kill "$API_PID" 2>/dev/null || true
  wait "$API_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

ready=0
for _ in {1..40}; do
  if "$VENV_DIR/bin/python" -c "from urllib.request import urlopen; urlopen('http://127.0.0.1:8000/api/health', timeout=1)" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 0.5
done
if [[ "$ready" != 1 ]]; then
  echo "Backend chưa khởi động được; xem lỗi ở trên rồi thử lại."
  exit 1
fi

echo "AQUAVERSE đang chạy tại http://localhost:5173"
echo "Dừng bằng Ctrl+C. Dữ liệu mẫu chỉ nằm trong thư mục Desktop/AQUAVERSE_DEMO."
cd "$ROOT_DIR/frontend"
npm run dev -- --host 127.0.0.1 --port 5173
