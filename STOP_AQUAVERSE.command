#!/bin/bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
DEMO_DIR="$HOME/Desktop/AQUAVERSE_DEMO"
PID_FILE="$DEMO_DIR/.run/aquaverse.pid"
if [[ ! -f "$PID_FILE" ]]; then echo "Không tìm thấy phiên AQUAVERSE đang chạy."; exit 0; fi
PID="$(cat "$PID_FILE")"
if ! [[ "$PID" =~ ^[0-9]+$ ]]; then echo "PID local không hợp lệ; không gửi tín hiệu."; exit 1; fi
if kill -0 "$PID" 2>/dev/null; then
  COMMAND_LINE="$(ps -p "$PID" -o command= || true)"
  if [[ "$COMMAND_LINE" != *"$ROOT_DIR/.venv/bin/uvicorn"*"app.main:app"*"127.0.0.1"* ]]; then
    echo "PID $PID không khớp máy chủ AQUAVERSE; không dừng tiến trình này."
    exit 1
  fi
  kill "$PID"
  for _ in {1..10}; do kill -0 "$PID" 2>/dev/null || break; sleep 1; done
  if kill -0 "$PID" 2>/dev/null; then kill -TERM "$PID"; fi
fi
rm -f "$PID_FILE"
echo "Đã dừng AQUAVERSE. Cơ sở dữ liệu vẫn được giữ tại $DEMO_DIR/aquaverse_demo.sqlite3"
