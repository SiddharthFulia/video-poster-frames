#!/usr/bin/env bash
set -euo pipefail

INPUT="${1:-fixtures/sample-10s.mp4}"
OUT="${2:-out/keyframes}"

mkdir -p "$OUT"

node ./dist/cli.js scene "$INPUT" \
  --output "$OUT" \
  --threshold 0.35 \
  --max-frames 30 \
  --min-gap 1.5 \
  --width 960 \
  --quality 82

ls -lh "$OUT"
