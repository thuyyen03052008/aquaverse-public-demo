#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
if [[ "$(uname -s)" != "Darwin" ]]; then echo "Script nghiệm thu này dành cho macOS."; exit 1; fi
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then echo "Hãy chạy START_AQUAVERSE.command trước."; exit 1; fi
if ! curl -fsS http://127.0.0.1:8000/api/health >/dev/null; then echo "AQUAVERSE chưa chạy. Mở bằng START_AQUAVERSE.command trước."; exit 1; fi
if ! "$ROOT/.venv/bin/python" -c 'import playwright' >/dev/null 2>&1; then
  "$ROOT/.venv/bin/python" -m pip install 'playwright>=1.54,<2'
fi
"$ROOT/.venv/bin/python" -m playwright install chromium
"$ROOT/.venv/bin/python" "$ROOT/tests/e2e/qa_redesign.py"

# Legacy module tests remain available separately but are no longer the primary UX.


echo "Xem kết quả và ảnh trong docs/qa/redesign."
