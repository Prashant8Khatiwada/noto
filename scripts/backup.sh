#!/usr/bin/env bash
# Backs up the database (files included: they live in it) and keeps the newest N.
#   pnpm db:backup                 -> ../noto-backups/noto-YYYYMMDD-HHMMSS.dump
#   BACKUP_DIR=/path KEEP=30 pnpm db:backup
# Restore into a NEW database, check it, then switch over:
#   createdb noto_restore && pg_restore --no-owner -d noto_restore <file>.dump
set -euo pipefail
cd "$(dirname "$0")/.."
[[ -z "${DATABASE_URL:-}" && -f .env ]] && { set -a; . ./.env; set +a; }
: "${DATABASE_URL:?DATABASE_URL is not set}"
DIR=${BACKUP_DIR:-../noto-backups}; KEEP=${KEEP:-14}
mkdir -p "$DIR"
FILE="$DIR/noto-$(date +%Y%m%d-%H%M%S).dump"
pg_dump -Fc "$DATABASE_URL" -f "$FILE"
pg_restore --list "$FILE" >/dev/null # fails if the file is unreadable
echo "Backed up to $FILE ($(du -h "$FILE" | cut -f1))"
# keep the newest $KEEP scheduled backups; named ones (before-migration dumps) are never touched
ls -1t "$DIR"/noto-2*.dump 2>/dev/null | tail -n +$((KEEP + 1)) | while read -r old; do rm -- "$old"; echo "Removed $old"; done
