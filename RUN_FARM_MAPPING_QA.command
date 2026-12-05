#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
if [[ "$(uname -s)" != "Darwin" ]]; then echo 'Chỉ chạy QA .command trên macOS'; exit 1; fi
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then echo 'Hãy chạy START_AQUAVERSE.command trước'; exit 1; fi
curl -fsS 'http://127.0.0.1:8000/api/health' >/dev/null || { echo 'AQUAVERSE chưa chạy trên localhost:8000'; exit 1; }
"$ROOT/.venv/bin/python" -m pip install -q 'playwright>=1.54,<2'
"$ROOT/.venv/bin/python" -m playwright install chromium
"$ROOT/.venv/bin/python" "$ROOT/tests/e2e/qa_farm_mapping.py"
echo 'Kiểm tra ảnh và kết quả tại docs/qa/farm-mapping/'
