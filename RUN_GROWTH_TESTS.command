#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then
  echo "Chưa có môi trường .venv. Chạy START_AQUAVERSE.command trước."; exit 1
fi
"$ROOT/.venv/bin/python" -m pytest "$ROOT/backend/tests" -q
