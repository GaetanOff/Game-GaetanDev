#!/bin/sh
# Sauvegarde compressée de la base de production, conservée 14 jours.
# Usage (depuis le dossier du projet sur le serveur) : ./scripts/backup-db.sh
# Cron quotidien à 4 h : 0 4 * * * cd /opt/game-gaetandev && ./scripts/backup-db.sh >> backups/backup.log 2>&1
set -eu

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${KEEP_DAYS:-14}"
STAMP="$(date +%Y-%m-%d_%H%M)"
mkdir -p "$BACKUP_DIR"

docker compose --env-file .env.production exec -T db \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --clean --if-exists' \
  | gzip > "$BACKUP_DIR/casino_$STAMP.sql.gz"

find "$BACKUP_DIR" -name 'casino_*.sql.gz' -mtime "+$KEEP_DAYS" -delete
echo "Sauvegarde OK : $BACKUP_DIR/casino_$STAMP.sql.gz"
