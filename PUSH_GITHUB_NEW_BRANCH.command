#!/bin/bash
set -Eeuo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
echo 'Đẩy bản AQUAVERSE lên BRANCH MỚI. Không thay main hoặc xóa repo cũ.'
read -r -p 'Nhập nhánh mới (mặc định aquaverse-final-20261205): ' BRANCH
BRANCH="${BRANCH:-aquaverse-final-20261205}"
if ! [[ "$BRANCH" =~ ^[a-zA-Z0-9][a-zA-Z0-9._/-]*$ ]]; then
  echo 'Tên nhánh không hợp lệ'; exit 1
fi
if [ -d .git ]; then
  echo 'Thư mục đã là Git repo; không thay đổi tự động.'; exit 1
fi
git init -b "$BRANCH"
git remote add origin https://github.com/thuyyen03052008/aquaverse-public-demo.git
git add .
git commit -m 'AQUAVERSE final event demo - full stack release candidate'
echo 'Đẩy lên GitHub. Có thể cần đăng nhập GitHub trên máy của bạn.'
git push -u origin "$BRANCH"
echo "Hoàn tất. Branch: $BRANCH. Tạo backend Render bằng Dockerfile ở thư mục gốc."
