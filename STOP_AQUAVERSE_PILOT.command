#!/bin/bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
PID_FILE="$HOME/Documents/AQUAVERSE_PILOT/.run/server.pid"
if [[ ! -f "$PID_FILE" ]]; then echo 'Không tìm thấy tiến trình pilot do script quản lý.'; exit 0; fi
pid="$(cat "$PID_FILE")"
if [[ "$pid" =~ ^[0-9]+$ ]] && kill -0 "$pid" 2>/dev/null; then
  cmd="$(ps -p "$pid" -o command= || true)"
  if [[ "$cmd" == *"$ROOT/.venv/bin/uvicorn"*"--port 8010"* ]]; then
    kill "$pid"; echo 'Đã dừng máy chủ pilot. DỮ LIỆU KHÔNG BỊ XÓA.'
  else
    echo 'PID khác với tiến trình AQUAVERSE pilot; không tắt.'; exit 1
  fi
fi
rm -f "$PID_FILE"
