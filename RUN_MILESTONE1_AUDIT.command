#!/bin/bash
# Read-only code checks + non-destructive SQLite snapshot and temporary restore.
# Does NOT deploy, overwrite application code, restart servers, or modify user records.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
REPORT_DIR="$ROOT/docs/qa/milestone1"
mkdir -p "$REPORT_DIR"
REPORT="$REPORT_DIR/LOCAL_READINESS.md"
LOG="$REPORT_DIR/LOCAL_READINESS.log"
PY="$ROOT/.venv/bin/python"
if [[ ! -x "$PY" ]]; then PY="$(command -v python3 || command -v python || true)"; fi
NODE="$(command -v node || true)"
NPM="$(command -v npm || true)"
OVERALL=0
{
  echo '# AQUAVERSE — Mốc 1: kiểm tra máy thực tế'
  echo
  echo "- Ngày chạy: $(date '+%Y-%m-%d %H:%M:%S %Z')"
  echo "- Mã nguồn: $ROOT"
  echo '- Quy trình này không cập nhật GitHub hoặc sửa dữ liệu trang trại.'
  echo
  echo '| Hạng mục | Kết quả |'
  echo '|---|---|'
} > "$REPORT"
: > "$LOG"
record() { printf '| %s | %s |\n' "$1" "$2" >> "$REPORT"; printf '%s: %s\n' "$1" "$2"; }
run_check() {
  local label="$1"; shift
  printf '\n===== %s =====\n' "$label" >> "$LOG"
  if "$@" >> "$LOG" 2>&1; then record "$label" 'PASS'; else record "$label" 'FAIL — xem LOCAL_READINESS.log'; OVERALL=1; fi
}
if [[ -z "$PY" ]]; then record 'Python' 'FAIL — chưa cài Python'; OVERALL=1; else
  run_check 'Backend pytest' "$PY" -m pytest "$ROOT/backend/tests" -q
fi
if [[ -z "$NODE" ]]; then record 'Node' 'FAIL — chưa cài Node.js'; OVERALL=1; else
  run_check 'Sơ đồ Farm (Node)' "$NODE" --disable-warning=ExperimentalWarning --experimental-strip-types --test "$ROOT/tests/frontend/farm_layout.test.mjs"
fi
if [[ -z "$NPM" ]]; then record 'npm' 'FAIL — chưa cài npm'; OVERALL=1; else
  if [[ ! -x "$ROOT/frontend/node_modules/.bin/vite" ]]; then
    echo 'Đang cài frontend dependencies cho môi trường chạy hiện tại (yêu cầu Internet)...'
    run_check 'npm ci' "$NPM" ci --prefix "$ROOT/frontend" --no-audit --no-fund
  fi
  if [[ -x "$ROOT/frontend/node_modules/.bin/vite" ]]; then
    run_check 'React production build + TypeScript' "$NPM" run build --prefix "$ROOT/frontend"
    run_check 'Frontend lint' "$NPM" run lint --prefix "$ROOT/frontend"
  else
    record 'React build' 'BLOCKED — thiếu Vite/node_modules; chưa thể nghiệm thu frontend'
    OVERALL=1
  fi
fi
DB_FILE="${AQUAVERSE_DB_FILE:-$HOME/Desktop/AQUAVERSE_DEMO/aquaverse_demo.sqlite3}"
if [[ -f "$DB_FILE" && -n "$PY" ]]; then
  run_check 'SQLite backup + restore drill' "$PY" "$ROOT/tools/verify_database_backup.py" --database "$DB_FILE" --backup-dir "$(dirname "$DB_FILE")/backups" --report "$REPORT_DIR/DATA_SAFETY.json"
else
  record 'SQLite backup + restore drill' 'NOT RUN — chưa thấy database ở đường dẫn mặc định; dùng AQUAVERSE_DB_FILE nếu khác'
  OVERALL=1
fi
record 'Browser PC/mobile' 'NOT RUN — cần nghiệm thu bằng browser QA trên ứng dụng local; không tự ghi dữ liệu demo'
record 'Mac native/Safari' 'NOT VERIFIED — xác nhận riêng trên thiết bị'
{
  echo
  echo "**Kết luận tự động:** $([[ $OVERALL == 0 ]] && echo 'Các bước kiểm thử tự động đã chạy đạt, nhưng browser QA vẫn còn thiếu.' || echo 'Chưa đạt đầy đủ mốc 1. Kiểm tra hạng mục FAIL/BLOCKED/NOT RUN.')"
  echo
  echo 'Không dùng báo cáo này như giấy chứng nhận an toàn triển khai thương mại.'
} >> "$REPORT"
echo
printf 'Báo cáo: %s\n' "$REPORT"
printf 'Chi tiết: %s\n' "$LOG"
exit "$OVERALL"
