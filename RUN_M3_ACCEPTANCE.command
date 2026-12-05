#!/bin/bash
# M3 QA: disposable database, loopback:8001 only. Never touches the existing Mac app at 8000.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
OUT="$ROOT/docs/qa/m3"
REPORT="$OUT/LOCAL_M3_READINESS.md"
LOG="$OUT/LOCAL_M3_READINESS.log"
mkdir -p "$OUT"
: > "$LOG"
if [[ "$(uname -s)" != "Darwin" ]]; then echo "This QA script is for macOS."; exit 1; fi
if lsof -nP -iTCP:8001 -sTCP:LISTEN >/dev/null 2>&1; then echo 'Port 8001 busy: do not kill an unknown server.'; exit 1; fi
{
 echo '# AQUAVERSE — Milestone 3 local QA'; echo
 echo "- Date: $(date '+%Y-%m-%d %H:%M:%S %z')"
 echo "- Source: $ROOT"
 echo '- Safety: ephemeral SQLite; port 8001; no real farm records'; echo
} > "$REPORT"
status=0
run() {
 local title="$1"; shift
 echo "===== $title =====" >> "$LOG"
 if "$@" >> "$LOG" 2>&1; then
   echo "- $title: **PASS**" >> "$REPORT"
 else
   echo "- $title: **FAIL** (see LOCAL_M3_READINESS.log)" >> "$REPORT"
   status=1
 fi
}
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then python3 -m venv "$ROOT/.venv"; fi
PY="$ROOT/.venv/bin/python"
run 'Backend dependency installation' "$PY" -m pip install -q -r "$ROOT/backend/requirements.txt"
if [[ "$status" -eq 0 ]]; then run 'Backend complete test suite' env PYTHONPATH="$ROOT/backend" "$PY" -m pytest -q "$ROOT/backend/tests"; fi
run 'Farm layout Node tests' node --experimental-strip-types --test "$ROOT/tests/frontend/farm_layout.test.mjs"
if [[ ! -x "$ROOT/frontend/node_modules/.bin/vite" ]]; then
 run 'npm ci' npm ci --prefix "$ROOT/frontend" --no-audit --no-fund
fi
if [[ "$status" -eq 0 ]]; then run 'React TypeScript + Vite build' npm run build --prefix "$ROOT/frontend"; fi
run 'Frontend lint (warnings are nonfatal)' npm run lint --prefix "$ROOT/frontend"
if [[ "$status" -ne 0 ]]; then echo 'Build/test failure — see readiness report'; exit 1; fi
run 'Playwright Python' "$PY" -m pip install -q 'playwright>=1.54,<2'
run 'Playwright Chromium' "$PY" -m playwright install chromium
if [[ "$status" -ne 0 ]]; then echo 'Browser prerequisites unavailable'; exit 1; fi
QA_DIR="$(mktemp -d "${TMPDIR:-/tmp}/aquaverse_m3_qa.XXXXXXXX")"
SERVER_PID=''
cleanup() {
 if [[ -n "$SERVER_PID" ]]; then kill -TERM "$SERVER_PID" 2>/dev/null || true; wait "$SERVER_PID" 2>/dev/null || true; fi
 rm -rf "$QA_DIR"
}
trap cleanup EXIT
export AQUAVERSE_BROWSER_QA=1
export AQUAVERSE_PUBLIC_DEMO=1
export AQUAVERSE_PUBLIC_ORIGIN='http://127.0.0.1:8001'
export AQUAVERSE_DEMO_AUTOLOGIN=0
export AQUAVERSE_DATABASE_URL="sqlite:///$QA_DIR/m3_browser_test.sqlite3"
export AQUAVERSE_BROWSER_QA_DB_DIR="$QA_DIR"
export AQUAVERSE_TEST_URL='http://127.0.0.1:8001'
unset OPENAI_API_KEY
"$PY" -m uvicorn app.main:app --app-dir "$ROOT/backend" --host 127.0.0.1 --port 8001 >> "$LOG" 2>&1 &
SERVER_PID=$!
ready=0
for i in {1..40}; do
 if curl -fsS 'http://127.0.0.1:8001/api/health' >> "$LOG" 2>&1; then ready=1; break; fi
 if ! kill -0 "$SERVER_PID" 2>/dev/null; then break; fi
 sleep 1
done
if [[ "$ready" -ne 1 ]]; then echo '- Isolated QA server: **FAIL**' >> "$REPORT"; exit 1; fi
echo '- Isolated QA server: **PASS**' >> "$REPORT"
run 'M3 connected browser journey (Chromium)' "$PY" "$ROOT/tests/e2e/qa_m3_integration.py"
# Full five-milestone acceptance runs WebKit against the same disposable DB/server;
# this is NOT identical to native Safari acceptance on the user's Mac.
if [[ "${AQUAVERSE_FULL_ACCEPTANCE:-0}" == '1' ]]; then
 run 'Playwright WebKit' "$PY" -m playwright install webkit
 if [[ "$status" -eq 0 ]]; then
   run 'M3 connected browser journey (WebKit)' env AQUAVERSE_QA_BROWSER=webkit AQUAVERSE_QA_OUTPUT_DIR="$ROOT/docs/qa/final/webkit" "$PY" "$ROOT/tests/e2e/qa_m3_integration.py"
 fi
fi
cat >> "$REPORT" <<'END'

## Manual QA still required

- [ ] Safari on Mac: select farm, open AquaSim, ask AquaMentor and export passport.
- [ ] Mobile real-device interactions; browser automation is only partial coverage.
- [ ] Pilot data security, scientific validation and user testing are NOT certified.

Reports: docs/qa/m3/results.json and LOCAL_M3_READINESS.log.
END
echo "M3 report: $REPORT"
echo "M3 browser results: $OUT/results.json"
if [[ "$status" -ne 0 ]]; then echo 'M3 QA has failures; do not accept M3 yet.'; exit 1; fi
echo 'M3 automated checks passed; manual Safari acceptance remains.'
