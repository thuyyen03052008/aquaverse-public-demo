#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
if [[ "$(uname -s)" != 'Darwin' ]]; then echo 'Bộ kiểm thử .command dành cho macOS.'; exit 1; fi
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then echo 'Hãy chạy START_AQUAVERSE.command trước.'; exit 1; fi
echo '1/5 — Python / FastAPI / mô hình:'
(cd "$ROOT/backend" && "$ROOT/.venv/bin/python" -m pytest -q)
echo '2/5 — Bố cục Farm ổn định (Node 22.16+):'
node --disable-warning=ExperimentalWarning --experimental-strip-types --test "$ROOT/tests/frontend/farm_layout.test.mjs"
echo '3/5 — TypeScript + Vite production build:'
npm run build --prefix "$ROOT/frontend"
echo '4/5 — Browser QA (nếu server đã chạy):'
if curl -fsS 'http://127.0.0.1:8000/api/health' >/dev/null; then
  "$ROOT/RUN_BROWSER_QA.command"
else
  echo 'SKIPPED: Server chưa chạy. Mở START_AQUAVERSE.command rồi chạy RUN_BROWSER_QA.command riêng.'
fi

echo "5/5 — Farm Mapping Browser QA (chỉ demo local):"
if curl -fsS http://127.0.0.1:8000/api/health >/dev/null; then
  "$ROOT/RUN_FARM_MAPPING_QA.command"
else
  echo "SKIPPED: cần khởi động localhost trước khi chạy Farm Mapping QA"
fi
