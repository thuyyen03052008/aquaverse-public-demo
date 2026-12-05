#!/bin/bash
# Controlled LOCAL pilot with persistent data. NEVER shares a public/demo database.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PILOT_DIR="$HOME/Documents/AQUAVERSE_PILOT"
DB="$PILOT_DIR/aquaverse_pilot.sqlite3"
RUN="$PILOT_DIR/.run"
LOG="$PILOT_DIR/logs"
PORT=8010
PID_FILE="$RUN/server.pid"
[[ "$(uname -s)" = Darwin ]] || { echo 'Chỉ hỗ trợ macOS.'; exit 1; }
for cmd in python3 node npm curl lsof; do command -v "$cmd" >/dev/null || { echo "Thiếu $cmd"; exit 1; }; done
[[ -f "$DB" ]] || { echo 'Chưa có database pilot riêng. Chạy CREATE_PILOT_USER.command trước.'; exit 1; }
[[ ! -L "$DB" && ! -L "$PILOT_DIR" ]] || { echo 'Từ chối symlink ở dữ liệu pilot.'; exit 1; }
mkdir -p "$RUN" "$LOG" "$PILOT_DIR/backups"
chmod 700 "$PILOT_DIR" "$RUN" "$LOG" "$PILOT_DIR/backups"
if [[ -f "$PID_FILE" ]]; then
  oldpid="$(cat "$PID_FILE")"
  if [[ "$oldpid" =~ ^[0-9]+$ ]] && kill -0 "$oldpid" 2>/dev/null; then
    command_line="$(ps -p "$oldpid" -o command= || true)"
    if [[ "$command_line" == *"$ROOT/.venv/bin/uvicorn"*"--port $PORT"* ]]; then
      echo "Pilot đang chạy ở http://127.0.0.1:$PORT"; open "http://127.0.0.1:$PORT"; exit 0
    fi
    echo 'PID thuộc tiến trình khác; không tự tắt.'; exit 1
  fi
  rm -f "$PID_FILE"
fi
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo 'Port 8010 đang được dùng. Không tự tắt ứng dụng khác.'; exit 1
fi
[[ -x "$ROOT/.venv/bin/python" ]] || python3 -m venv "$ROOT/.venv"
"$ROOT/.venv/bin/python" -m pip install -q -r "$ROOT/backend/requirements.txt"
if [[ ! -x "$ROOT/frontend/node_modules/.bin/vite" || ! -x "$ROOT/frontend/node_modules/.bin/tsc" ]]; then
  if [[ -f "$ROOT/frontend/package-lock.json" ]]; then
    npm ci --prefix "$ROOT/frontend" --no-audit --no-fund
  else
    # First build creates a lockfile; freeze it before any remote production deployment.
    npm install --prefix "$ROOT/frontend" --no-audit --no-fund
  fi
fi
VITE_AQUAVERSE_CONNECTED_DEFAULT=true npm run build --prefix "$ROOT/frontend"
# Verification is mandatory BEFORE backend schema initialization may write to persistent DB.
"$ROOT/.venv/bin/python" "$ROOT/tools/verify_database_backup.py" \
  --database "$DB" --backup-dir "$PILOT_DIR/backups" \
  --report "$LOG/last_verified_backup.json" > "$LOG/backup_run.log"
export AQUAVERSE_DATABASE_URL="sqlite:///$DB"
export AQUAVERSE_PUBLIC_DEMO=0
export AQUAVERSE_DEMO_AUTOLOGIN=0
export AQUAVERSE_ALLOW_SELF_SIGNUP=0
export AQUAVERSE_SECURE_COOKIES=0 # HTTP allowed only on loopback; do NOT expose publicly
export AQUAVERSE_BROWSER_QA=0
nohup "$ROOT/.venv/bin/uvicorn" app.main:app --app-dir "$ROOT/backend" \
  --host 127.0.0.1 --port "$PORT" --workers 1 > "$LOG/server.log" 2>&1 < /dev/null &
pid=$!
echo "$pid" > "$PID_FILE"
ready=0
for _ in {1..30}; do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then ready=1; break; fi
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  sleep 1
done
if [[ "$ready" != 1 ]]; then
  echo 'Không khởi động được: xem logs/server.log.'
  cat "$LOG/server.log" | tail -35
  rm -f "$PID_FILE"
  exit 1
fi
open "http://127.0.0.1:$PORT"
echo "PILOT CỤC BỘ: http://127.0.0.1:$PORT"
echo "DB BỀN VỮNG: $DB"
echo 'Đăng nhập bằng email + mật khẩu pilot đã tạo.'
echo 'KHÔNG public, KHÔNG dùng để quyết định điều trị/thu hoạch dựa vào AquaSim hoặc AI.'
