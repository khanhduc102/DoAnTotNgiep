#!/bin/sh
# Khôi phục DUCHOME từ một file do deploy/backup.sh tạo ra:
#   sh deploy/restore.sh backups/duchome-20261203-023000.tar.gz
# GHI ĐÈ toàn bộ database và ảnh hiện tại. Script hỏi xác nhận trước khi làm
# (chạy không hỏi: CONFIRM=dong-y sh deploy/restore.sh <file>).
# Các container db và backend phải đang chạy (docker compose up -d).
set -eu
cd "$(dirname "$0")/.."

FILE=${1:-}
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "Cách dùng: sh deploy/restore.sh backups/duchome-<ngày>-<giờ>.tar.gz" >&2
  exit 1
fi
COMPOSE=${COMPOSE:-docker compose}

if [ "${CONFIRM:-}" != "dong-y" ]; then
  printf 'Khôi phục sẽ GHI ĐÈ database và ảnh hiện tại bằng %s.\nGõ "dong-y" để tiếp tục: ' "$FILE"
  read -r answer
  [ "$answer" = "dong-y" ] || { echo "Đã hủy."; exit 1; }
fi

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
tar -xzf "$FILE" -C "$TMP"
[ -f "$TMP/duchome.sql" ] && [ -f "$TMP/uploads.tar" ] || { echo "File sao lưu thiếu duchome.sql hoặc uploads.tar" >&2; exit 1; }

# File .sql có sẵn DROP TABLE + CREATE TABLE cho từng bảng
$COMPOSE exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -u root duchome' < "$TMP/duchome.sql"
$COMPOSE exec -T backend sh -c 'find /app/uploads -mindepth 1 -delete && tar -C /app/uploads -xf -' < "$TMP/uploads.tar"

echo "Đã khôi phục từ $FILE."
