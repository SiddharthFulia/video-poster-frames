#!/usr/bin/env bash
set -euo pipefail

INPUT="${1:-fixtures/sample-10s.mp4}"
OUT="${2:-out/poster.jpg}"

mkdir -p "$(dirname "$OUT")"

node ./dist/cli.js thumbnail "$INPUT" \
  --output "$OUT" \
  --width 1280 \
  --quality 80 \
  --sample 120

echo "wrote $OUT"
