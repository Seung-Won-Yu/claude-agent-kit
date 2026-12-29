#!/usr/bin/env bash
# Set up ~/.claude with this kit and the pinned third-party skills.
#
#   ./scripts/install.sh             everything
#   ./scripts/install.sh --kit-only  without the third-party skills and plugins
#
# Existing files with the same name are moved to
# ~/.claude/backups/claude-agent-kit-<timestamp>/ first. settings.json is
# created from config/settings.sample.json only when there is none; an existing
# one is never changed. Third-party skills that are already there are kept.
# Plugins register themselves in settings.json, so they are installed only when
# this script created that file.
set -euo pipefail

case "${1:-}" in
  ""|--kit-only) ;;
  *) echo "Usage: $0 [--kit-only]" >&2; exit 2 ;;
esac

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

NEW_SETTINGS=""
if [ -e "$TARGET/settings.json" ]; then
  SETTINGS="kept as it is. Compare it with config/settings.sample.json: the guard hooks run only when settings.json lists them."
else
  # The sample points at $HOME/.claude; follow CLAUDE_CONFIG_DIR when it is set.
  python3 - "$ROOT_DIR/config/settings.sample.json" "$TARGET" <<'PY'
import pathlib, sys
sample, target = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8"), pathlib.Path(sys.argv[2])
if target != pathlib.Path.home() / ".claude":
    sample = sample.replace("$HOME/.claude/", f"{target}/")
(target / "settings.json").write_text(sample, encoding="utf-8")
PY
  SETTINGS="created from config/settings.sample.json, guard hooks on"
  NEW_SETTINGS=1
fi

FAILED="" PLUGINS=""
if [ "${1:-}" != "--kit-only" ]; then
  echo "Fetching the pinned third-party skills..."
  python3 "$ROOT_DIR/scripts/install-specialists.py" --apply --missing || FAILED=1
  python3 "$ROOT_DIR/scripts/tune-external-skills.py" --apply
  add_plugins() {
    claude plugin marketplace add anthropics/claude-plugins-official &&
      claude plugin marketplace add anthropics/claude-plugins-community &&
      claude plugin install frontend-design@claude-plugins-official &&
      claude plugin install eli5@claude-community
  }
  if [ -n "$NEW_SETTINGS" ] && command -v claude >/dev/null && add_plugins; then
    PLUGINS="frontend-design, eli5"
  else
    PLUGINS="not installed by this script, see README.md"
  fi
fi

echo
echo "Installed into $TARGET"
echo "settings.json: $SETTINGS"
if [ -n "$PLUGINS" ]; then echo "Plugins: $PLUGINS"; fi
if [ -d "$BACKUP" ]; then echo "Previous files: $BACKUP"; fi
if [ -n "$FAILED" ]; then
  echo "The third-party skills were not installed. Check the network and run this again." >&2
  exit 1
fi
echo "Start a new Claude Code session to use it."
