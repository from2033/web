#!/usr/bin/env bash
set -euo pipefail

root_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
"$root_dir/deploy/build-support-and-deploy.sh"
"$root_dir/deploy/build-and-deploy.sh"
