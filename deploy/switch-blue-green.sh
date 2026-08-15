#!/usr/bin/env bash
set -euo pipefail

image="${1:?Usage: switch-blue-green.sh <image-tag>}"
root="/opt/web-5656ai"
deploy_dir="$root/deploy-blue-green"
router_dir="$root/router"
active_file="$router_dir/active-slot"
public_base_url="${PUBLIC_BASE_URL:-https://web.5656ai.com}"
lock_file="$root/deploy.lock"

exec 9>"$lock_file"
if ! flock -w "${DEPLOY_LOCK_WAIT_SECONDS:-300}" 9; then
  echo "Timed out waiting for another web-5656ai deployment" >&2
  exit 75
fi

previous="$(cat "$active_file" 2>/dev/null || true)"
if [[ "$previous" == "blue" ]]; then next="green"; else next="blue"; fi
next_container="web-5656ai-$next"
previous_container="${previous:+web-5656ai-$previous}"

candidate_started=""
router_switched=""
router_created=""
completed=""
state_snapshot=""
state_changed=""
restore_state() {
  [[ -n "$state_snapshot" && -d "$state_snapshot" ]] || return 0
  for name in active-slot active-image previous-slot previous-image; do
    if [[ -f "$state_snapshot/$name" ]]; then
      cp "$state_snapshot/$name" "$router_dir/$name"
    else
      rm -f "$router_dir/$name"
    fi
  done
}
cleanup_failed_deploy() {
  status=$?
  if [[ "$completed" != "yes" ]]; then
    if [[ "$state_changed" == "yes" ]]; then restore_state; fi
    if [[ "$router_switched" == "yes" ]]; then
      if [[ -f "$router_dir/default.conf.previous" ]]; then
        cp "$router_dir/default.conf.previous" "$router_dir/default.conf"
        docker exec web-5656ai-router nginx -t >/dev/null 2>&1 || true
        docker exec web-5656ai-router nginx -s reload >/dev/null 2>&1 || true
      elif [[ "$router_created" == "yes" ]]; then
        docker rm -f web-5656ai-router >/dev/null 2>&1 || true
      fi
    fi
    if [[ "$candidate_started" == "yes" ]]; then
      docker update --restart=no "$next_container" >/dev/null 2>&1 || true
      docker rm -f "$next_container" >/dev/null 2>&1 || true
    fi
    rm -f "$router_dir"/.active-slot.next "$router_dir"/.active-image.next \
      "$router_dir"/.previous-slot.next "$router_dir"/.previous-image.next
  fi
  [[ -n "$state_snapshot" ]] && rm -rf "$state_snapshot"
  exit "$status"
}
trap cleanup_failed_deploy EXIT

mkdir -p "$router_dir"
if docker inspect web-5656ai-postgres >/dev/null 2>&1 && [[ -x "$deploy_dir/backup-postgres.sh" ]]; then
  "$deploy_dir/backup-postgres.sh"
fi
docker pull "$image"
docker rm -f "$next_container" >/dev/null 2>&1 || true
docker run -d \
  --name "$next_container" \
  --restart no \
  --stop-timeout 15 \
  --network deploy_default \
  -v /etc/web-5656ai/runtime.env:/run/secrets/runtime.env:ro \
  --memory "${WEB_MEMORY:-512m}" \
  --memory-swap "${WEB_MEMORY:-512m}" \
  --cpus "${WEB_CPUS:-1.5}" \
  --pids-limit "${WEB_PIDS_LIMIT:-512}" \
  "$image" >/dev/null
candidate_started="yes"

healthy=""
for _ in $(seq 1 45); do
  status="$(docker inspect --format '{{.State.Health.Status}}' "$next_container" 2>/dev/null || true)"
  if [[ "$status" == "healthy" ]]; then healthy="yes"; break; fi
  if [[ "$(docker inspect --format '{{.State.Status}}' "$next_container" 2>/dev/null || true)" == "exited" ]]; then break; fi
  sleep 2
done
if [[ "$healthy" != "yes" ]]; then
  docker logs "$next_container" --tail 80 >&2 || true
  exit 1
fi

sed "s/__UPSTREAM__/$next_container/g" "$deploy_dir/router/default.conf.template" > "$router_dir/default.conf.next"
if docker inspect web-5656ai-router >/dev/null 2>&1; then
  cp "$router_dir/default.conf" "$router_dir/default.conf.previous"
  mv "$router_dir/default.conf.next" "$router_dir/default.conf"
  router_switched="yes"
  if ! docker exec web-5656ai-router nginx -t >/dev/null; then
    mv "$router_dir/default.conf.previous" "$router_dir/default.conf"
    exit 1
  fi
  docker exec web-5656ai-router nginx -s reload
else
  mv "$router_dir/default.conf.next" "$router_dir/default.conf"
  docker run -d \
    --name web-5656ai-router \
    --restart unless-stopped \
    --network deploy_default \
    --memory 128m \
    --memory-swap 128m \
    --cpus 0.25 \
    --pids-limit 128 \
    -v "$router_dir":/etc/nginx/conf.d:ro \
    nginx:1.27-alpine >/dev/null
  router_created="yes"
  router_switched="yes"
fi

router_healthy=""
for _ in $(seq 1 15); do
  response="$(docker exec web-5656ai-router wget -qO- http://127.0.0.1:3000/api/health 2>/dev/null || true)"
  if grep -q '"ok":true' <<<"$response"; then router_healthy="yes"; break; fi
  sleep 1
done
if [[ "$router_healthy" != "yes" ]]; then
  if [[ -f "$router_dir/default.conf.previous" ]]; then
    mv "$router_dir/default.conf.previous" "$router_dir/default.conf"
    docker exec web-5656ai-router nginx -s reload || true
  fi
  exit 1
fi

public_healthy=""
for _ in $(seq 1 15); do
  response="$(curl -fsS --max-time 10 "$public_base_url/api/health" 2>/dev/null || true)"
  if grep -q '"ok":true' <<<"$response" && curl -fsS --max-time 10 -o /dev/null "$public_base_url/"; then
    public_healthy="yes"
    break
  fi
  sleep 2
done
if [[ "$public_healthy" != "yes" ]]; then
  echo "Public verification failed: $public_base_url" >&2
  exit 1
fi

state_snapshot="$(mktemp -d "$router_dir/.state-snapshot.XXXXXX")"
for name in active-slot active-image previous-slot previous-image; do
  [[ -f "$router_dir/$name" ]] && cp "$router_dir/$name" "$state_snapshot/$name"
done
printf '%s\n' "$next" > "$router_dir/.active-slot.next"
printf '%s\n' "$image" > "$router_dir/.active-image.next"
if [[ -n "$previous" ]]; then
  printf '%s\n' "$previous" > "$router_dir/.previous-slot.next"
  docker inspect --format '{{.Config.Image}}' "$previous_container" > "$router_dir/.previous-image.next"
fi

docker update --restart=unless-stopped "$next_container" >/dev/null
state_changed="yes"
for name in active-slot active-image previous-slot previous-image; do
  [[ -f "$router_dir/.$name.next" ]] && mv "$router_dir/.$name.next" "$router_dir/$name"
done
completed="yes"
rm -rf "$state_snapshot"
state_snapshot=""

sleep "${DRAIN_SECONDS:-30}"
if [[ -n "$previous_container" ]]; then
  docker stop --timeout 15 "$previous_container" >/dev/null
  [[ "$(docker inspect --format '{{.State.Running}}' "$previous_container" 2>/dev/null || true)" != "true" ]] || {
    echo "Previous container is still running: $previous_container" >&2
    exit 1
  }
fi
trap - EXIT
printf 'active=%s image=%s previous=%s\n' "$next" "$image" "${previous:-none}"
