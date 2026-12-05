#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEMO_DIR="$HOME/Desktop/AQUAVERSE_DEMO"
RUN_DIR="$DEMO_DIR/.run"
LOG_DIR="$DEMO_DIR/logs"
DB_FILE="$DEMO_DIR/aquaverse_demo.sqlite3"
PID_FILE="$RUN_DIR/aquaverse.pid"
PORT=8000

if [[ "$(uname -s)" != "Darwin" ]]; then echo "Bản .command này dành cho macOS."; exit 1; fi
ARCH="$(uname -m)"
case "$ARCH" in arm64|x86_64) echo "macOS $ARCH" ;; *) echo "Kiến trúc $ARCH chưa được xác nhận; tiếp tục thử theo thiết lập Python/Node hiện có." ;; esac
for tool in python3 node npm; do command -v "$tool" >/dev/null || { echo "Thiếu $tool. Cài Python 3.10+ và Node.js 22+ rồi chạy lại."; exit 1; }; done
python3 -c 'import sys; raise SystemExit(0 if sys.version_info >= (3,10) else 1)' || { echo "Cần Python 3.10 trở lên."; exit 1; }
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' || { echo "Cần Node.js 22 trở lên."; exit 1; }
mkdir -p "$RUN_DIR" "$LOG_DIR"

if [[ -f "$PID_FILE" ]]; then
  OLD_PID="$(cat "$PID_FILE")"
  if [[ "$OLD_PID" =~ ^[0-9]+$ ]] && kill -0 "$OLD_PID" 2>/dev/null; then
    OLD_COMMAND="$(ps -p "$OLD_PID" -o command= || true)"
    if [[ "$OLD_COMMAND" == *"$ROOT_DIR/.venv/bin/uvicorn"*"app.main:app"*"127.0.0.1"* ]]; then
      echo "AQUAVERSE đã chạy. Mở http://127.0.0.1:$PORT"
      open "http://127.0.0.1:$PORT"
      exit 0
    fi
    if [[ "$OLD_COMMAND" == *"uvicorn"*"app.main:app"*"127.0.0.1"* ]]; then
      echo "Đang chạy AQUAVERSE từ một thư mục phiên bản khác."
      echo "Hãy dùng STOP_AQUAVERSE.command trong phiên bản cũ, sau đó mở lại AQUAVERSE Redesigned."
      exit 1
    fi
    echo "PID trong file không phải tiến trình AQUAVERSE; không dừng tiến trình đó."
    rm -f "$PID_FILE"
  else
    rm -f "$PID_FILE"
  fi
fi
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Cổng $PORT đang được ứng dụng khác dùng. Hãy đóng ứng dụng đó rồi chạy lại; AQUAVERSE không tự tắt tiến trình khác."
  exit 1
fi

if [[ ! -x "$ROOT_DIR/.venv/bin/python" ]]; then python3 -m venv "$ROOT_DIR/.venv"; fi
"$ROOT_DIR/.venv/bin/python" -m pip install -q -r "$ROOT_DIR/backend/requirements.txt"
if [[ ! -x "$ROOT_DIR/frontend/node_modules/.bin/vite" || ! -x "$ROOT_DIR/frontend/node_modules/.bin/tsc" ]]; then
  echo "Đang cài gói frontend (lần đầu cần Internet và npm registry)..."
  npm ci --prefix "$ROOT_DIR/frontend" --no-audit --no-fund || {
    echo "Không tải được dependency npm. Kiểm tra kết nối Internet và chạy lại START_AQUAVERSE.command."; exit 1;
  }
fi
npm run build --prefix "$ROOT_DIR/frontend"
# Create a consistent SQLite snapshot before the first schema write on each launch.
# Backup only the explicitly configured local demo database. Never delete the source DB.
if [[ -f "$DB_FILE" ]]; then
  "$ROOT_DIR/.venv/bin/python" - "$DB_FILE" "$DEMO_DIR/backups" <<'PY_BACKUP'
import sqlite3, sys, datetime
from pathlib import Path
source, target_dir = Path(sys.argv[1]), Path(sys.argv[2])
target_dir.mkdir(parents=True, exist_ok=True)
name = 'aquaverse_' + datetime.datetime.now().strftime('%Y%m%d_%H%M%S_%f') + '.sqlite3'
target = target_dir / name
try:
    with sqlite3.connect(source.as_uri() + '?mode=ro', uri=True) as conn:
        with sqlite3.connect(target) as saved:
            conn.backup(saved)
    # Keep ten recent backups made by this launcher; do not touch user-created files.
    backups = sorted(target_dir.glob('aquaverse_????????_??????_??????.sqlite3'))
    for old in backups[:-10]:
        old.unlink()
    print(f'Đã sao lưu cơ sở dữ liệu: {target}')
except Exception as exc:
    target.unlink(missing_ok=True)
    raise SystemExit(f'Không thể sao lưu SQLite, dừng để bảo vệ dữ liệu: {exc}')
PY_BACKUP
fi

export AQUAVERSE_DEMO_AUTOLOGIN=1
export AQUAVERSE_LOCAL_ORIGIN="http://127.0.0.1:$PORT"
export AQUAVERSE_DATABASE_URL="sqlite:////${DB_FILE#/}"
(cd "$ROOT_DIR/backend" && "$ROOT_DIR/.venv/bin/python" seed_local_demo.py)
nohup env AQUAVERSE_DEMO_AUTOLOGIN="$AQUAVERSE_DEMO_AUTOLOGIN" AQUAVERSE_LOCAL_ORIGIN="$AQUAVERSE_LOCAL_ORIGIN" AQUAVERSE_DATABASE_URL="$AQUAVERSE_DATABASE_URL" \
  "$ROOT_DIR/.venv/bin/uvicorn" app.main:app --app-dir "$ROOT_DIR/backend" --host 127.0.0.1 --port "$PORT" \
  >"$LOG_DIR/server.log" 2>&1 < /dev/null &
echo "$!" > "$PID_FILE"

ready=0
for _ in {1..30}; do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null; then ready=1; break; fi
  sleep 1
done
if [[ "$ready" != 1 ]]; then
  echo "AQUAVERSE chưa khởi động. Xem log: $LOG_DIR/server.log"
  rm -f "$PID_FILE"
  exit 1
fi
open "http://127.0.0.1:$PORT"
echo "AQUAVERSE đang chạy tại http://127.0.0.1:$PORT"
echo "Cơ sở dữ liệu local: $DB_FILE"
