#!/bin/sh
# Upload the series media in series/media/ to the private R2 bucket. Needs Node and a Cloudflare login (npx wrangler login).
# Usage: tools/series-storage/upload.sh            (uploads every epNNN/NNN.mp4 and .vtt that is new or changed)
#        tools/series-storage/upload.sh ep005      (only one episode folder)
set -e
BUCKET="${BUCKET:-daybreak-series}"
cd "$(dirname "$0")/../.."
for f in $(cd series/media && find ${1:-.} -type f \( -name '*.mp4' -o -name '*.vtt' \) | sed 's#^\./##' | sort); do
  case "$f" in ep[0-9][0-9][0-9]/[0-9][0-9][0-9].mp4) ct=video/mp4;; ep[0-9][0-9][0-9]/[0-9][0-9][0-9].vtt) ct=text/vtt;; *) echo "skip $f (name must look like ep001/001.mp4)"; continue;; esac
  echo "upload $f"
  npx wrangler r2 object put "$BUCKET/$f" --file "series/media/$f" --content-type "$ct" --remote
done
