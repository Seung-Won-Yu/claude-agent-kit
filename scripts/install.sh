#!/usr/bin/env bash
# Merge-install this kit into ~/.claude. Existing files with the same name are
# moved to ~/.claude/backups/claude-agent-kit-<timestamp>/ first. settings.json
# is never written: merge config/settings.sample.json by hand.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
BACKUP="$TARGET/backups/claude-agent-kit-$(date +%Y%m%d-%H%M%S)-$$"

for link in "$TARGET" "$TARGET/skills" "$TARGET/agents" "$TARGET/hooks"; do
  if [ -L "$link" ]; then
    echo "Refusing to install through a symlink: $link" >&2
    exit 1
  fi
done
mkdir -p "$TARGET/skills" "$TARGET/agents" "$TARGET/hooks"

put() { # put <source> <destination>
  local relative="${2#"$TARGET"/}"
  if [ -e "$2" ]; then
    mkdir -p "$BACKUP/$(dirname "$relative")"
    mv "$2" "$BACKUP/$relative"
  fi
  cp -R "$1" "$2"
}

put "$ROOT_DIR/CLAUDE.md" "$TARGET/CLAUDE.md"
for dir in "$ROOT_DIR"/skills/*/; do
  put "${dir%/}" "$TARGET/skills/$(basename "$dir")"
done
for file in "$ROOT_DIR"/agents/*.md; do
  put "$file" "$TARGET/agents/$(basename "$file")"
done
for file in "$ROOT_DIR"/hooks/*.py; do
  put "$file" "$TARGET/hooks/$(basename "$file")"
  chmod +x "$TARGET/hooks/$(basename "$file")"
done
put "$ROOT_DIR/config/statusline.sh" "$TARGET/statusline.sh"

echo "Installed into $TARGET"
if [ -d "$BACKUP" ]; then echo "Previous files: $BACKUP"; fi
echo "Next: merge config/settings.sample.json into $TARGET/settings.json yourself,"
echo "then run: python3 scripts/install-specialists.py --apply"
