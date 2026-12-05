#!/bin/bash
# Release candidate acceptance on Mac. Destructive checks ONLY use an isolated temporary SQLite DB.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PORT=8001
TMP_BASE="${TMPDIR:-/tmp}"
TMP_BASE="${TMP_BASE%/}"
OUT="$ROOT/docs/qa/production"
REPORT="$OUT/LOCAL_ACCEPTANCE.md"
mkdir -p "$OUT"
PASS=0
FAIL=0
SKIP=0
PID=''
QA_DIR=''
if [[ "$(uname -s)" != 'Darwin' ]]; then echo 'Đây là kiểm thử Mac; không chạy trên máy chủ khác.'; exit 1; fi
for c in python3 npm node curl lsof; do command -v "$c" >/dev/null || { echo "Thiếu: $c"; exit 1; }; done
if lsof -nP -iTCP:$PORT -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Cổng $PORT đang được dùng; hãy đóng cửa sổ AQUAVERSE QA cũ trước. Không tự kill tiến trình khác."; exit 1
fi
{
  echo '# AQUAVERSE — Kiểm thử bản tích hợp trên Mac'
  echo
  echo "- Thời điểm: $(date '+%Y-%m-%d %H:%M:%S %z')"
  echo '- CSDL: SQLite tạm; không sửa bản AQUAVERSE 8000 hoặc pilot 8010'
  echo '- Bản giao diện: Mekong Living World / AQUI'
  echo
  echo '| Kiểm thử | Kết quả |'
  echo '|---|---|'
} > "$REPORT"
run(){
  local title="$1"; shift
  local log="$OUT/$(printf %s "$title" | tr ' ' '_').log"
  echo "--- $title ---"
  if "$@" > "$log" 2>&1; then
    echo "| $title | **PASS** |" >> "$REPORT"
    PASS=$((PASS+1)); echo "PASS: $title"
  else
    echo "| $title | **FAIL** — $(basename "$log") |" >> "$REPORT"
    FAIL=$((FAIL+1)); echo "FAIL: $title — xem $log"
    tail -35 "$log" || true
  fi
}
cleanup(){
  if [[ -n "$PID" ]]; then kill "$PID" >/dev/null 2>&1 || true; wait "$PID" >/dev/null 2>&1 || true; fi
  if [[ -n "$QA_DIR" && -d "$QA_DIR" ]]; then
    case "$QA_DIR" in "$TMP_BASE"/aquaverse_prod_qa.*) rm -rf -- "$QA_DIR";;
      *) echo 'Từ chối xóa thư mục QA ngoài đường dẫn tạm tiêu chuẩn.';; esac
  fi
}
trap cleanup EXIT INT TERM
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then python3 -m venv "$ROOT/.venv"; fi
PY="$ROOT/.venv/bin/python"
run 'Python dependencies' "$PY" -m pip install -q -r "$ROOT/backend/requirements.txt" playwright pytest
if [[ "$FAIL" -ne 0 ]]; then exit 1; fi
if [[ -f "$ROOT/frontend/package-lock.json" ]]; then
  run 'Reproducible npm ci' npm ci --prefix "$ROOT/frontend" --no-audit --no-fund
else
  run 'Initial npm install' npm install --prefix "$ROOT/frontend" --no-audit --no-fund
fi
if [[ "$FAIL" -ne 0 ]]; then exit 1; fi
run 'Frontend TypeScript' npm run lint --prefix "$ROOT/frontend"
run 'Frontend unit tests' npm test --prefix "$ROOT/frontend"
run 'React production build' env VITE_AQUAVERSE_CONNECTED_DEFAULT=true npm run build --prefix "$ROOT/frontend"
run 'Complete backend pytest' env PYTHONPATH="$ROOT/backend" "$PY" -m pytest -q "$ROOT/backend/tests" --disable-warnings
if [[ "$FAIL" -ne 0 ]]; then
  echo '- Browser QA: **NOT RUN** because build/tests failed.' >> "$REPORT"
  echo "Báo cáo: $REPORT"; exit 1
fi
run 'Install Chromium and WebKit' "$PY" -m playwright install chromium webkit
if [[ "$FAIL" -ne 0 ]]; then
  echo '- Browser QA: **NOT RUN** because browsers were not installed.' >> "$REPORT"
  echo "Báo cáo: $REPORT"; exit 1
fi
QA_DIR="$(mktemp -d "$TMP_BASE/aquaverse_prod_qa.XXXXXXXX")"
export AQUAVERSE_DATABASE_URL="sqlite:///$QA_DIR/browser.sqlite3"
export AQUAVERSE_BROWSER_QA_DB_DIR="$QA_DIR"
export AQUAVERSE_BROWSER_QA=1
export AQUAVERSE_PUBLIC_DEMO=1
export AQUAVERSE_PUBLIC_ORIGIN="http://127.0.0.1:$PORT"
export AQUAVERSE_DEMO_AUTOLOGIN=0
export AQUAVERSE_QA_URL="http://127.0.0.1:$PORT"
export AQUAVERSE_QA_OUT="$OUT"
unset OPENAI_API_KEY
"$ROOT/.venv/bin/uvicorn" app.main:app --app-dir "$ROOT/backend" --host 127.0.0.1 --port "$PORT" > "$OUT/isolated_server.log" 2>&1 &
PID=$!
ready=0
for i in {1..35}; do
  if curl -fsS "$AQUAVERSE_QA_URL/api/health" >/dev/null 2>&1; then ready=1; break; fi
  if ! kill -0 "$PID" 2>/dev/null; then break; fi
  sleep 1
done
if [[ "$ready" -ne 1 ]]; then
  echo '| Isolated API startup | **FAIL** |' >> "$REPORT"
  tail -35 "$OUT/isolated_server.log" || true
  echo "Báo cáo: $REPORT"; exit 1
fi
run 'Chromium connected UI smoke' env AQUAVERSE_QA_BROWSER=chromium "$PY" "$ROOT/tests/e2e/qa_new_ui_connected.py"
run 'WebKit connected UI smoke' env AQUAVERSE_QA_BROWSER=webkit "$PY" "$ROOT/tests/e2e/qa_new_ui_connected.py"
{
  echo
  echo "- Passed checks: $PASS"
  echo "- Failed checks: $FAIL"
  echo '- Actual Mac Safari and mobile device manual testing: **NOT VERIFIED**.'
  echo '- Real field data and biologically calibrated model: **NOT VERIFIED**.'
  echo '- Public production security + HTTPS hosting: **NOT VERIFIED**.'
  if [[ "$FAIL" -ne 0 ]]; then echo '- Conclusion: **BLOCKED**, do not deploy.';
  else echo '- Conclusion: **Automated local technical acceptance passed**, controlled pilot still requires separate review.'; fi
} >> "$REPORT"
echo "Báo cáo: $REPORT"
cat "$REPORT"
[[ "$FAIL" -eq 0 ]]
