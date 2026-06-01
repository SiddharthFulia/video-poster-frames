#!/usr/bin/env bash
set -euo pipefail

INPUT="${1:-fixtures/sample-10s.mp4}"
OUT="${2:-out/grid.jpg}"

mkdir -p "$(dirname "$OUT")"

node ./dist/cli.js grid "$INPUT" \
  --output "$OUT" \
  --cols 5 \
  --rows 4 \
  --tile-width 240 \
  --padding 6 \
  --background "#0a0a0e" \
  --quality 85

echo "wrote $OUT"
