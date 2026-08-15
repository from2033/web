#!/usr/bin/env bash
set -euo pipefail

registry="${ACR_REGISTRY:-crpi-x3ikv33wcxmeq4c0.cn-hongkong.personal.cr.aliyuncs.com}"
namespace="${ACR_NAMESPACE:-5656ai}"
repository="${ACR_REPOSITORY:-web-5656ai}"
acr_username="${ACR_USERNAME:-sniper_2020}"
keychain_service="${ACR_KEYCHAIN_SERVICE:-acr-personal-5656ai}"
platform="${IMAGE_PLATFORM:-linux/amd64}"
server="${DEPLOY_SERVER:-root@8.217.244.181}"
ssh_key="${DEPLOY_SSH_KEY:-$HOME/.ssh/briefings_deploy}"
tag="${IMAGE_TAG:-$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short HEAD 2>/dev/null || printf local)}"
image="$registry/$namespace/$repository:$tag"
root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

node_major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || printf 0)"
if (( node_major < 22 )); then
  node_bin=""
  for candidate in "$HOME"/.nvm/versions/node/v22*/bin; do
    [[ -x "$candidate/node" ]] && node_bin="$candidate"
  done
  [[ -n "$node_bin" ]] || { echo "Node.js 22 or newer is required for the local build" >&2; exit 1; }
  export PATH="$node_bin:$PATH"
fi

command -v docker >/dev/null || { echo "Docker CLI is required" >&2; exit 1; }
if ! docker info >/dev/null 2>&1 && command -v colima >/dev/null; then
  colima start
fi
docker info >/dev/null || { echo "Docker engine is not running" >&2; exit 1; }
docker buildx version >/dev/null || { echo "docker buildx is required" >&2; exit 1; }

cd "$root_dir"
if [[ "${SKIP_LOCAL_BUILD:-0}" != 1 ]]; then
  npm ci
  npm run guides:audit --if-present
  npm run build
fi
[[ -f "$root_dir/dist/server/vinext-server.json" ]] || {
  echo "Missing dist/server/vinext-server.json; run the local production build first" >&2
  exit 1
}

docker buildx build \
  --platform "$platform" \
  --file "$root_dir/deploy/Dockerfile" \
  --tag "$image" \
  --provenance=false \
  --push \
  "$root_dir"

acr_password() {
  if [[ -n "${ACR_PASSWORD:-}" ]]; then
    printf '%s' "$ACR_PASSWORD"
  elif command -v security >/dev/null; then
    security find-generic-password -a "$acr_username" -s "$keychain_service" -w
  else
    echo "Set ACR_PASSWORD or configure the macOS Keychain entry $keychain_service" >&2
    return 1
  fi
}

acr_password | ssh -i "$ssh_key" "$server" \
  "docker login --username '$acr_username' --password-stdin '$registry'" >/dev/null
logout_registry() {
  ssh -i "$ssh_key" "$server" "docker logout '$registry'" >/dev/null 2>&1 || true
}
trap logout_registry EXIT

ssh -i "$ssh_key" "$server" 'mkdir -p /opt/web-5656ai/deploy-blue-green/router'
scp -i "$ssh_key" \
  "$root_dir/deploy/switch-blue-green.sh" \
  "$root_dir/deploy/rollback-blue-green.sh" \
  "$root_dir/deploy/backup-postgres.sh" \
  "$server:/opt/web-5656ai/deploy-blue-green/"
scp -i "$ssh_key" \
  "$root_dir/deploy/router/default.conf.template" \
  "$server:/opt/web-5656ai/deploy-blue-green/router/default.conf.template"
ssh -i "$ssh_key" "$server" \
  "chmod 0755 /opt/web-5656ai/deploy-blue-green/*.sh && /opt/web-5656ai/deploy-blue-green/switch-blue-green.sh '$image'"
logout_registry
trap - EXIT

printf 'deployed=%s\n' "$image"
