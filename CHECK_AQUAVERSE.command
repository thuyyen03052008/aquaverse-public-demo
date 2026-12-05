#!/bin/bash
set -euo pipefail

DEMO_DIR="$HOME/Desktop/AQUAVERSE_DEMO"
PID_FILE="$DEMO_DIR/.run/aquaverse.pid"
DB_FILE="$DEMO_DIR/aquaverse_demo.sqlite3"
if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then echo "Tiến trình: đang chạy (PID $(cat "$PID_FILE"))"; else echo "Tiến trình: đã dừng"; fi
if command -v curl >/dev/null && curl -fsS http://127.0.0.1:8000/api/health; then echo; else echo "API: không phản hồi tại http://127.0.0.1:8000"; fi
if [[ -f "$DB_FILE" ]]; then echo "Cơ sở dữ liệu: có ($DB_FILE)"; else echo "Cơ sở dữ liệu: chưa tạo"; fi
if [[ -f "$DEMO_DIR/logs/server.log" ]]; then echo "Log: $DEMO_DIR/logs/server.log"; fi
