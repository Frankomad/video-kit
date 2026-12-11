#!/usr/bin/env bash
# install.sh: set up video-kit on macOS (Linux: install ffmpeg, yt-dlp, uv and Node yourself, then run with --no-brew).
#
# Safe to re-run; it never overwrites an existing file, link or skill.
#
#   bootstrap/install.sh [options]
#     --dry-run      print what would happen, change nothing
#     --no-brew      skip Homebrew packages
#     --skills       link the 28 video skills into Claude Code (~/.claude/skills, or $CLAUDE_CONFIG_DIR/skills)
#     --remotion     npm install the Remotion template
#     --models       download the default Whisper model now (about 1.6 GB, ~/.cache/huggingface)
#     -h, --help
set -euo pipefail
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
DRY=0; BREW=1; SKILLS=0; REMOTION=0; MODELS=0
for a in "$@"; do case "$a" in
  --dry-run) DRY=1;; --no-brew) BREW=0;; --skills) SKILLS=1;; --remotion) REMOTION=1;; --models) MODELS=1;;
  -h|--help) awk 'NR>1 && /^#/ {sub(/^# ?/,""); print; next} NR>1 {exit}' "$0"; exit 0;;
  *) echo "unknown option $a (see --help)" >&2; exit 2;;
esac; done
do_() { if [ $DRY = 1 ]; then echo "would run: $*"; else echo "+ $*"; "$@"; fi; }
have() { command -v "$1" >/dev/null 2>&1; }

if [ $BREW = 1 ]; then
  if have brew; then do_ brew bundle --file "$REPO/bootstrap/Brewfile" --no-upgrade
  else echo "Homebrew not found (https://brew.sh); install ffmpeg@7, yt-dlp, uv and node yourself"; fi
fi

have uv || { echo "uv is required (brew install uv)"; exit 1; }
if [ -x "$REPO/.venv/bin/vk" ]; then echo "ok  .venv with vk already exists"
else
  do_ uv venv -q --python 3.12 "$REPO/.venv"
  do_ uv pip install -q -p "$REPO/.venv" -e "$REPO[dev]"
fi
mkdir -p "$HOME/.local/bin"
if [ -e "$HOME/.local/bin/vk" ]; then echo "ok  ~/.local/bin/vk exists (left alone)"
else do_ ln -s "$REPO/.venv/bin/vk" "$HOME/.local/bin/vk"; fi
case ":$PATH:" in *":$HOME/.local/bin:"*) ;; *) echo "note: add ~/.local/bin to PATH to run vk from anywhere";; esac
[ -e "$REPO/.env" ] || do_ cp "$REPO/.env.example" "$REPO/.env"

if [ $SKILLS = 1 ]; then
  dest="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills"
  do_ mkdir -p "$dest"
  for d in "$REPO"/skills/*/*/; do
    n="$(basename "$d")"
    if [ -e "$dest/$n" ] || [ -L "$dest/$n" ]; then echo "ok  skill $n already in $dest (left alone)"
    else do_ ln -s "${d%/}" "$dest/$n"; fi
  done
fi

if [ $REMOTION = 1 ]; then
  ( cd "$REPO/templates/remotion-scenes" && if [ -d node_modules ]; then echo "ok  Remotion node_modules present"; else do_ npm install --no-fund --no-audit; fi )
fi

if [ $MODELS = 1 ]; then
  if [ "$(uname -s)-$(uname -m)" = "Darwin-arm64" ]; then
    do_ uv run -q --no-project --python 3.12 --with mlx-whisper --with huggingface_hub python -c \
      "from huggingface_hub import snapshot_download; snapshot_download('mlx-community/whisper-large-v3-turbo')"
  else
    do_ uv run -q --no-project --python 3.12 --with faster-whisper python -c \
      "from faster_whisper import WhisperModel; WhisperModel('large-v3-turbo')"
  fi
fi

[ $DRY = 1 ] || "$REPO/.venv/bin/vk" doctor || true
echo; echo "Next: put ELEVENLABS_API_KEY in $REPO/.env if you want vk voice; see README.md"
