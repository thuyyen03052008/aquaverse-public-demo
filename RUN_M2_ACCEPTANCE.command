#!/bin/bash
# AQUAVERSE M2: tests on a disposable SQLite DB and a dedicated local-only port.
# Does NOT touch ~/Desktop/AQUAVERSE_DEMO or the existing port 8000 app.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/docs/qa/m2"
mkdir -p "$OUT"
REPORT="$OUT/LOCAL_M2_READINESS.md"
LOG="$OUT/LOCAL_M2_READINESS.log"

if [[ "$(uname -s)" != "Darwin" ]]; then echo "This command is intended for macOS."; exit 1; fi
if lsof -nP -iTCP:8001 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 8001 is busy. Stop the existing listener yourself before running QA."
  exit 1
fi
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then python3 -m venv "$ROOT/.venv"; fi
PY="$ROOT/.venv/bin/python"
{
  echo "# AQUAVERSE — Milestone 2 acceptance"
  echo ""
  echo "- Date: $(date '+%Y-%m-%d %H:%M:%S %z')"
  echo "- Source: $ROOT"
  echo "- QA database: disposable, separate from the Mac demo database"
  echo "- Port: localhost:8001 (port 8000 remains untouched)"
  echo ""
} > "$REPORT"

run() {
  label="$1"; shift
  echo "===== $label =====" | tee -a "$LOG"
  if "$@" >>"$LOG" 2>&1; then
    echo "- $label: **PASS**" >> "$REPORT"
  else
    echo "- $label: **FAIL** (inspect LOCAL_M2_READINESS.log)" >> "$REPORT"
    echo "FAILED: $label. See $LOG"
    exit 1
  fi
}
: > "$LOG"
run "Backend dependencies" "$PY" -m pip install -q -r "$ROOT/backend/requirements.txt"
run "Backend tests" env PYTHONPATH="$ROOT/backend" "$PY" -m pytest -q "$ROOT/backend/tests"
run "Farm layout tests" node --disable-warning=ExperimentalWarning --experimental-strip-types --test "$ROOT/tests/frontend/farm_layout.test.mjs"
if [[ ! -x "$ROOT/frontend/node_modules/.bin/vite" || ! -x "$ROOT/frontend/node_modules/.bin/tsc" ]]; then
  run "npm ci" npm ci --prefix "$ROOT/frontend" --no-audit --no-fund
fi
run "React TypeScript production build" npm run build --prefix "$ROOT/frontend"
run "Frontend lint (warnings need review)" npm run lint --prefix "$ROOT/frontend"
run "Playwright Python package" "$PY" -m pip install -q 'playwright>=1.54,<2'
run "Playwright Chromium" "$PY" -m playwright install chromium

QA_DIR="$(mktemp -d "${TMPDIR:-/tmp}/aquaverse_m2_qa.XXXXXXXX")"
SERVER_PID=""
cleanup() {
  if [[ -n "$SERVER_PID" ]]; then kill -TERM "$SERVER_PID" 2>/dev/null || true; wait "$SERVER_PID" 2>/dev/null || true; fi
  rm -rf "$QA_DIR"
}
trap cleanup EXIT
export AQUAVERSE_BROWSER_QA=1
export AQUAVERSE_PUBLIC_DEMO=1
export AQUAVERSE_PUBLIC_ORIGIN='http://127.0.0.1:8001'
export AQUAVERSE_DEMO_AUTOLOGIN=0
export AQUAVERSE_DATABASE_URL="sqlite:///$QA_DIR/m2_browser_test.sqlite3"
export AQUAVERSE_BROWSER_QA_DB_DIR="$QA_DIR"
unset OPENAI_API_KEY
"$PY" -m uvicorn app.main:app --app-dir "$ROOT/backend" --host 127.0.0.1 --port 8001 >>"$LOG" 2>&1 &
SERVER_PID=$!
ready=0
for i in {1..40}; do
  if curl -fsS 'http://127.0.0.1:8001/api/health' >>"$LOG" 2>&1; then ready=1; break; fi
  if ! kill -0 "$SERVER_PID" 2>/dev/null; then break; fi
  sleep 1
done
if [[ "$ready" -ne 1 ]]; then
  echo "- QA server: **FAIL**" >>"$REPORT"
  echo "QA server could not start; inspect $LOG"
  exit 1
fi
echo "- Isolated QA server: **PASS**" >>"$REPORT"
export AQUAVERSE_TEST_URL='http://127.0.0.1:8001'

browser_failed=0
if "$PY" "$ROOT/tests/e2e/qa_redesign.py" >>"$LOG" 2>&1; then
  echo "- Browser baseline QA: **PASS**" >>"$REPORT"
else
  browser_failed=1
  echo "- Browser baseline QA: **FAIL**" >>"$REPORT"
fi
if "$PY" "$ROOT/tests/e2e/qa_m2_release.py" >>"$LOG" 2>&1; then
  echo "- Browser M2 QA: **PASS**" >>"$REPORT"
else
  browser_failed=1
  echo "- Browser M2 QA: **FAIL**" >>"$REPORT"
fi

cat >>"$REPORT" <<'END'

## Remaining manual gates

- [ ] Safari: Farm create/edit, journal corrections/history and simulation controls.
- [ ] Real iPhone/Android touchscreen interaction, where available.
- [ ] Check all four modules through the actual locally launched release.
- [ ] Verify no real farm data were imported into the disposable QA DB.

This report does not validate biological forecasts or commercial security readiness.
END

echo "Report: $REPORT"
echo "Log: $LOG"
echo "Browser results: $OUT/results.json and docs/qa/redesign/results.json"
if [[ "$browser_failed" -ne 0 ]]; then
  echo "Some browser tests failed. Do not sign off Milestone 2 yet."
  exit 1
fi
echo "Automated M2 acceptance checks PASSED. Manual Safari acceptance remains."
