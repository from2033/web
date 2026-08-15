#!/usr/bin/env bash
set -euo pipefail

mail_image="${1:?Usage: switch-support-services.sh <mail-image> <asr-image>}"
asr_image="${2:?Usage: switch-support-services.sh <mail-image> <asr-image>}"
network="${WEB_NETWORK:-deploy_default}"
stamp="$(date -u +%Y%m%dT%H%M%SZ)"

docker network inspect "$network" >/dev/null
docker pull "$mail_image"
docker pull "$asr_image"

wait_healthy() {
  local container="$1"
  local healthy=""
  for _ in $(seq 1 45); do
    local state health
    state="$(docker inspect --format '{{.State.Status}}' "$container" 2>/dev/null || true)"
    health="$(docker inspect --format '{{.State.Health.Status}}' "$container" 2>/dev/null || true)"
    if [[ "$health" == healthy ]]; then healthy=yes; break; fi
    [[ "$state" == exited ]] && break
    sleep 2
  done
  if [[ "$healthy" != yes ]]; then
    docker logs "$container" --tail 100 >&2 || true
    return 1
  fi
}

run_service() {
  local name="$1" image="$2" env_file="$3" memory="$4" cpus="$5"
  docker run -d --name "$name" --restart unless-stopped --stop-timeout 30 \
    --network "$network" --env-file "$env_file" \
    --memory "$memory" --memory-swap "$memory" --cpus "$cpus" --pids-limit 256 \
    "$image" >/dev/null
}

for spec in \
  "web-5656ai-mail|$mail_image|/etc/web-5656ai/mail.env|512m|0.5" \
  "web-5656ai-asr|$asr_image|/etc/web-5656ai/asr.env|768m|0.75"; do
  IFS='|' read -r stable image env_file memory cpus <<<"$spec"
  [[ -f "$env_file" ]] || { echo "Missing runtime env: $env_file" >&2; exit 1; }
  candidate="$stable-candidate"
  previous="$stable-previous-$stamp"

  docker rm -f "$candidate" >/dev/null 2>&1 || true
  run_service "$candidate" "$image" "$env_file" "$memory" "$cpus"
  wait_healthy "$candidate"
  docker rm -f "$candidate" >/dev/null

  had_previous=""
  if docker inspect "$stable" >/dev/null 2>&1; then
    docker stop --time 30 "$stable" >/dev/null || true
    docker rename "$stable" "$previous"
    had_previous=yes
  fi

  if ! run_service "$stable" "$image" "$env_file" "$memory" "$cpus" || ! wait_healthy "$stable"; then
    docker rm -f "$stable" >/dev/null 2>&1 || true
    if [[ "$had_previous" == yes ]]; then
      docker rename "$previous" "$stable"
      docker start "$stable" >/dev/null
    fi
    exit 1
  fi
  printf 'service=%s image=%s previous=%s\n' "$stable" "$image" "${had_previous:+$previous}"
done
