#!/bin/bash
# Compress event photos for the speaker kit (macOS, uses built-in `sips`).
#
# Usage:  tools/compress.sh "<folder with one sub-folder per speaker>"
#   e.g.  tools/compress.sh ~/Downloads/"DevFest Speaker Photos"
#
# Each sub-folder name should match a speaker (e.g. "Pankaj Parkar").
# Output: photos/event/<speaker-slug>/01.jpg … (long edge 2048px, JPEG q80 ≈ 300–800 KB)
# Then list the 2–4 best files first in that speaker's "photos" array in speakers.js.
set -euo pipefail
SRC="${1:?Pass the folder that contains one sub-folder per speaker}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/photos/event"
mkdir -p "$OUT"
shopt -s nullglob nocaseglob
for dir in "$SRC"/*/; do
  name="$(basename "$dir")"
  slug="$(echo "$name" | tr '[:upper:]' '[:lower:]' | sed -E 's/[^a-z0-9]+/-/g; s/^-|-$//g')"
  mkdir -p "$OUT/$slug"; i=0
  for f in "$dir"*.{jpg,jpeg,png,heic}; do
    i=$((i+1)); n=$(printf "%02d" $i)
    sips -s format jpeg -s formatOptions 80 -Z 2048 "$f" --out "$OUT/$slug/$n.jpg" >/dev/null
  done
  echo "$name → photos/event/$slug ($i photos, $(du -sh "$OUT/$slug" | cut -f1))"
done
