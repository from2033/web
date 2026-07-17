#!/bin/sh
set -eu

# Only remove known hand-copy production work directories after they have been
# inactive for at least one day. Customer deliveries live in MinIO, not /tmp.
find /tmp -mindepth 1 -maxdepth 1 -type d -mmin +1440 \
  \( -name 'batch[0-9]*' -o -name 'scb-*' -o -name 'rebuild[0-9]*' -o -name 'export[0-9]*' -o -name 'prev-src*' \) \
  -exec rm -rf -- {} +

# Keep images and layers used during the last seven days. Docker never prunes
# images referenced by an existing container or any named volume data here.
docker image prune -af --filter 'until=168h'
docker builder prune -af --filter 'until=168h'
