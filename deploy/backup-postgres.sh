#!/usr/bin/env bash
set -euo pipefail

backup_dir="/opt/web-5656ai/backups/postgres"
release="/opt/web-5656ai/current"
mkdir -p "$backup_dir"
chmod 700 "$backup_dir"
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
temporary="$(mktemp "$backup_dir/.web-5656ai-${timestamp}.XXXXXX.sql.gz")"
backup="$backup_dir/web-5656ai-${timestamp}.sql.gz"
trap 'rm -f "$temporary"' EXIT

prune_backups() {
  local cutoff newest file day mtime keep
  local -a files
  declare -A kept_days=()
  cutoff=$(( $(date +%s) - 30 * 24 * 60 * 60 ))
  newest=0
  mapfile -t files < <(find "$backup_dir" -maxdepth 1 -type f -name 'web-5656ai-*.sql.gz' -printf '%T@ %p\n' | sort -nr | cut -d' ' -f2-)
  for file in "${files[@]}"; do
    [[ "$(basename "$file")" =~ ^web-5656ai-([0-9]{8})T ]] || continue
    day="${BASH_REMATCH[1]}"
    mtime="$(stat -c %Y "$file")"
    keep=""
    if (( newest < 7 )); then
      keep="yes"
      newest=$((newest + 1))
    fi
    if (( mtime >= cutoff )) && [[ -z "${kept_days[$day]:-}" ]]; then
      keep="yes"
      kept_days[$day]="yes"
    fi
    if [[ "$keep" != "yes" ]]; then
      rm -f -- "$file"
      printf 'pruned_backup=%s\n' "$file"
    fi
  done
}

docker exec web-5656ai-postgres pg_dump \
  --username web5656ai \
  --dbname web5656ai \
  --format plain \
  --no-owner \
  --no-privileges | gzip -9 > "$temporary"
gzip -t "$temporary"
chmod 600 "$temporary"
mv "$temporary" "$backup"

app_image="$(cat /opt/web-5656ai/router/active-image)"
docker image inspect "$app_image" >/dev/null
docker run --rm \
  --network deploy_default \
  --env-file /etc/web-5656ai/runtime.env \
  -v "$release/scripts/upload-backup-to-oss.mjs":/app/scripts/upload-backup-to-oss.mjs:ro \
  -v "$backup_dir":/backups:ro \
  -w /app \
  "$app_image" \
  node scripts/upload-backup-to-oss.mjs "/backups/$(basename "$backup")" >/dev/null

prune_backups
printf 'backup=%s\n' "$backup"
