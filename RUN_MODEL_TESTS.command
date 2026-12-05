#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
if [[ "$(uname -s)" != "Darwin" ]]; then echo "Script nghiệm thu Mac (có thể chạy pytest thủ công trên Linux)."; fi
if [[ ! -x "$ROOT/.venv/bin/python" ]]; then
  echo "Chưa có môi trường Python. Chạy START_AQUAVERSE.command trước."; exit 1
fi
"$ROOT/.venv/bin/python" -m pytest "$ROOT/backend/tests" -q
printf '\nĐã kiểm tra các phép tính mô phỏng và bản ghi nhật ký trên cơ sở dữ liệu thử nghiệm.\n'
