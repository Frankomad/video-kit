#!/usr/bin/env bash
# Render a scene.json with the Main or Vertical composition.
#
#   ./render.sh <Main|Vertical> <out.mp4> <abs/path/scene.json> <abs/path/media>
#
# Equivalent to (cwd = this folder):
#   npx remotion render src/index.ts Main out.mp4 --props=/abs/path/scene.json --public-dir=/abs/path/media
set -euo pipefail
if [ $# -lt 4 ]; then
  echo "usage: $0 <Main|Vertical> <out.mp4> <scene.json> <media-dir> [extra remotion flags...]" >&2
  exit 2
fi
COMP="$1"; OUT="$2"; PROPS="$3"; PUB="$4"; shift 4
abs() { case "$1" in /*) printf '%s' "$1";; *) printf '%s/%s' "$(pwd)" "$1";; esac; }
OUT="$(abs "$OUT")"; PROPS="$(abs "$PROPS")"; PUB="$(abs "$PUB")"
cd "$(dirname "$0")"
[ -d node_modules ] || npm install --no-fund --no-audit
exec npx remotion render src/index.ts "$COMP" "$OUT" --props="$PROPS" --public-dir="$PUB" "$@"
