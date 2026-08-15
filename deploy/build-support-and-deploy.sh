#!/usr/bin/env bash
set -euo pipefail

registry="${ACR_REGISTRY:-crpi-x3ikv33wcxmeq4c0.cn-hongkong.personal.cr.aliyuncs.com}"
namespace="${ACR_NAMESPACE:-5656ai}"
acr_username="${ACR_USERNAME:-sniper_2020}"
keychain_service="${ACR_KEYCHAIN_SERVICE:-acr-personal-5656ai}"
platform="${IMAGE_PLATFORM:-linux/amd64}"
server="${DEPLOY_SERVER:-root@8.217.244.181}"
ssh_key="${DEPLOY_SSH_KEY:-$HOME/.ssh/briefings_deploy}"
tag="${IMAGE_TAG:-$(date -u +%Y%m%dT%H%M%SZ)-$(git rev-parse --short HEAD 2>/dev/null || printf local)}"
root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mail_image="$registry/$namespace/${ACR_MAIL_REPOSITORY:-web-5656ai-mail}:$tag"
asr_image="$registry/$namespace/${ACR_ASR_REPOSITORY:-web-5656ai-asr}:$tag"

docker info >/dev/null 2>&1 || { command -v colima >/dev/null && colima start; }
docker info >/dev/null || { echo "Docker engine is not running" >&2; exit 1; }
docker buildx version >/dev/null || { echo "docker buildx is required" >&2; exit 1; }
docker run --rm -v "$root_dir/deploy/asr-relay:/app:ro" -w /app \
  node:22-bookworm-slim node --test server.test.mjs

# Build serially to keep the local Docker VM's peak disk I/O predictable.
docker buildx build --platform "$platform" --file "$root_dir/deploy/mail-relay/Dockerfile" \
  --tag "$mail_image" --provenance=false --push "$root_dir/deploy/mail-relay"
docker buildx build --platform "$platform" --file "$root_dir/deploy/asr-relay/Dockerfile" \
  --tag "$asr_image" --provenance=false --push "$root_dir/deploy/asr-relay"

acr_password() {
  if [[ -n "${ACR_PASSWORD:-}" ]]; then printf '%s' "$ACR_PASSWORD"
  elif command -v security >/dev/null; then security find-generic-password -a "$acr_username" -s "$keychain_service" -w
  else echo "Set ACR_PASSWORD or configure macOS Keychain service $keychain_service" >&2; return 1
  fi
}
acr_password | ssh -i "$ssh_key" "$server" "docker login --username '$acr_username' --password-stdin '$registry'" >/dev/null
logout_registry() { ssh -i "$ssh_key" "$server" "docker logout '$registry'" >/dev/null 2>&1 || true; }
trap logout_registry EXIT
scp -i "$ssh_key" "$root_dir/deploy/switch-support-services.sh" "$server:/opt/web-5656ai/deploy-blue-green/"
ssh -i "$ssh_key" "$server" \
  "chmod 0755 /opt/web-5656ai/deploy-blue-green/switch-support-services.sh && /opt/web-5656ai/deploy-blue-green/switch-support-services.sh '$mail_image' '$asr_image'"
logout_registry
trap - EXIT
printf 'mail=%s\nasr=%s\n' "$mail_image" "$asr_image"
