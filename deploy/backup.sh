#!/bin/sh
# Sao lưu DUCHOME đang chạy bằng Docker: database MySQL + ảnh tải lên, gộp thành một file
#   backups/duchome-<ngày>-<giờ>.tar.gz   (bên trong: duchome.sql, uploads.tar)
# Giữ KEEP bản mới nhất (mặc định 14), xóa các bản cũ hơn.
# Chạy từ bất kỳ đâu:  sh deploy/backup.sh
# Chạy tự động 2h30 mỗi đêm (crontab -e):
#   30 2 * * * cd ~/duchome && sh deploy/backup.sh >> backups/backup.log 2>&1
# File sao lưu chứa dữ liệu người dùng (cả mật khẩu đã băm): chỉ chủ máy đọc được, nên chép thêm ra máy khác.
set -eu
cd "$(dirname "$0")/.."

KEEP=${KEEP:-14}
DIR=${BACKUP_DIR:-backups}
# Lệnh compose; đặt COMPOSE_FILE trong .env (xem .env.docker.example) thì `docker compose` tự dùng cả bản máy chủ
COMPOSE=${COMPOSE:-docker compose}
STAMP=$(date +%Y%m%d-%H%M%S)

umask 077
mkdir -p "$DIR"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# --single-transaction: chụp nhất quán mà không khóa bảng khi web vẫn đang chạy
$COMPOSE exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysqldump -u root --single-transaction --no-tablespaces --routines duchome' \
  > "$TMP/duchome.sql"
$COMPOSE exec -T backend tar -C /app/uploads -cf - . > "$TMP/uploads.tar"

FILE="$DIR/duchome-$STAMP.tar.gz"
tar -C "$TMP" -czf "$FILE" duchome.sql uploads.tar

# Giữ KEEP bản mới nhất
ls -1t "$DIR"/duchome-*.tar.gz | tail -n +"$((KEEP + 1))" | while read -r old; do rm -f -- "$old"; done

echo "Đã sao lưu: $FILE ($(du -h "$FILE" | cut -f1))"
