#!/usr/bin/env bash
set -euo pipefail

root="/opt/web-5656ai"
deploy_dir="$root/deploy-blue-green"
router_dir="$root/router"
public_base_url="${PUBLIC_BASE_URL:-https://web.5656ai.com}"
exec 9>"$root/deploy.lock"
flock -w "${DEPLOY_LOCK_WAIT_SECONDS:-300}" 9 || { echo "Timed out waiting for another web-5656ai deployment" >&2; exit 75; }
current="$(cat "$router_dir/active-slot")"
previous="$(cat "$router_dir/previous-slot")"
current_container="web-5656ai-$current"
previous_container="web-5656ai-$previous"
previous_was_running="$(docker inspect --format '{{.State.Running}}' "$previous_container" 2>/dev/null || true)"
router_switched=""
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
cleanup_failed_rollback() {
  status=$?
  if [[ "$completed" != "yes" ]]; then
    if [[ "$state_changed" == "yes" ]]; then restore_state; fi
    if [[ "$router_switched" == "yes" && -f "$router_dir/default.conf.rollback" ]]; then
      cp "$router_dir/default.conf.rollback" "$router_dir/default.conf"
      docker exec web-5656ai-router nginx -t >/dev/null 2>&1 || true
      docker exec web-5656ai-router nginx -s reload >/dev/null 2>&1 || true
    fi
    if [[ "$previous_was_running" != "true" ]]; then
      docker stop --timeout 15 "$previous_container" >/dev/null 2>&1 || true
    fi
  fi
  [[ -n "$state_snapshot" ]] && rm -rf "$state_snapshot"
  exit "$status"
}
trap cleanup_failed_rollback EXIT
docker start "$previous_container" >/dev/null
for _ in $(seq 1 45); do
  [[ "$(docker inspect --format '{{.State.Health.Status}}' "$previous_container" 2>/dev/null || true)" == "healthy" ]] && break
  sleep 2
done
[[ "$(docker inspect --format '{{.State.Health.Status}}' "$previous_container")" == "healthy" ]]
sed "s/__UPSTREAM__/$previous_container/g" "$deploy_dir/router/default.conf.template" > "$router_dir/default.conf.next"
cp "$router_dir/default.conf" "$router_dir/default.conf.rollback"
mv "$router_dir/default.conf.next" "$router_dir/default.conf"
router_switched="yes"
if ! docker exec web-5656ai-router nginx -t >/dev/null; then
  mv "$router_dir/default.conf.rollback" "$router_dir/default.conf"
  exit 1
fi
docker exec web-5656ai-router nginx -s reload
public_healthy=""
for _ in $(seq 1 15); do
  response="$(curl -fsS --max-time 10 "$public_base_url/api/health" 2>/dev/null || true)"
  if grep -q '"ok":true' <<<"$response" && curl -fsS --max-time 10 -o /dev/null "$public_base_url/"; then
    public_healthy="yes"
    break
  fi
  sleep 2
done
[[ "$public_healthy" == "yes" ]] || { echo "Public rollback verification failed: $public_base_url" >&2; exit 1; }
current_image="$(docker inspect --format '{{.Config.Image}}' "$current_container")"
previous_image="$(docker inspect --format '{{.Config.Image}}' "$previous_container")"
state_snapshot="$(mktemp -d "$router_dir/.state-snapshot.XXXXXX")"
for name in active-slot active-image previous-slot previous-image; do
  [[ -f "$router_dir/$name" ]] && cp "$router_dir/$name" "$state_snapshot/$name"
done
printf '%s\n' "$previous" > "$router_dir/.active-slot.next"
printf '%s\n' "$previous_image" > "$router_dir/.active-image.next"
printf '%s\n' "$current" > "$router_dir/.previous-slot.next"
printf '%s\n' "$current_image" > "$router_dir/.previous-image.next"
state_changed="yes"
for name in active-slot active-image previous-slot previous-image; do
  mv "$router_dir/.$name.next" "$router_dir/$name"
done
completed="yes"
rm -rf "$state_snapshot"
state_snapshot=""
sleep "${DRAIN_SECONDS:-30}"
docker stop --timeout 15 "$current_container" >/dev/null
[[ "$(docker inspect --format '{{.State.Running}}' "$current_container" 2>/dev/null || true)" != "true" ]] || {
  echo "Former active container is still running: $current_container" >&2
  exit 1
}
trap - EXIT
printf 'rolled_back_to=%s\n' "$previous"
