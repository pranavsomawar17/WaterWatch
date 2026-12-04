#!/usr/bin/env bash
set -euo pipefail

# WaterWatch PostgreSQL Backup Script
# Usage: ./scripts/backup-db.sh [output_dir]

OUT_DIR="${1:-./backups}"
mkdir -p "$OUT_DIR"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="$OUT_DIR/waterwatch_${TIMESTAMP}.sql"

if [ -f ".env" ]; then
  set -a
  source .env
  set +a
fi

DB_URL="${DATABASE_URL:-postgresql://postgres:postgres@localhost:5432/waterwatch}"

if command -v pg_dump >/dev/null 2>&1; then
  pg_dump "$DB_URL" --no-owner --no-acl -f "$OUT_FILE"
  echo "Backup written to $OUT_FILE"
else
  echo "pg_dump not found in PATH. Use the API backup endpoint GET /api/admin/backup or run inside Postgres container." >&2
  exit 1
fi
