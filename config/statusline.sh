#!/bin/bash
# Claude Code statusline — dir + git branch + model + cost + context
# 등록: ~/.claude/settings.json > statusLine
#   { "type": "command", "command": "bash $HOME/.claude/statusline.sh" }

IN=$(cat)

DIR=$(printf '%s' "$IN" | jq -r '.workspace.current_dir // .cwd // empty' 2>/dev/null)
MODEL=$(printf '%s' "$IN" | jq -r '.model.display_name // empty' 2>/dev/null)
[ -z "$DIR" ] && DIR="$PWD"

OUT=""

# 디렉토리 (basename)
OUT+=$(printf '\033[38;5;110m%s\033[0m' "$(basename "$DIR")")

# git 브랜치
if BR=$(git -C "$DIR" rev-parse --abbrev-ref HEAD 2>/dev/null); then
  OUT+=$(printf ' \033[38;5;108m⑂ %s\033[0m' "$BR")
fi

# 모델
[ -n "$MODEL" ] && OUT+=$(printf ' \033[2m· %s\033[0m' "$MODEL")

# 세션 누적 비용
COST=$(printf '%s' "$IN" | jq -r '.cost.total_cost_usd // empty' 2>/dev/null)
[ -n "$COST" ] && OUT+=$(printf ' \033[2m$%.2f\033[0m' "$COST")

# 컨텍스트 사용량: 토큰 수(K)와 창 대비 %. 매 턴 이만큼 다시 읽으므로 비용 신호.
# 40만 이상 빨강(autoCompactWindow 400000 부근), 20만 이상 노랑.
CTX=$(printf '%s' "$IN" | jq -r '(.context_window.current_usage // {}) | ((.input_tokens // 0) + (.cache_creation_input_tokens // 0) + (.cache_read_input_tokens // 0))' 2>/dev/null)
PCT=$(printf '%s' "$IN" | jq -r '.context_window.used_percentage // empty' 2>/dev/null)
if [ -n "$CTX" ] && [ "$CTX" -gt 0 ] 2>/dev/null; then
  K=$((CTX / 1000))
  if [ "$CTX" -ge 400000 ]; then C=203; elif [ "$CTX" -ge 200000 ]; then C=179; else C=108; fi
  OUT+=$(printf ' \033[38;5;%sm◔ %sk%s\033[0m' "$C" "$K" "${PCT:+ ${PCT%.*}%}")
elif [ "$(printf '%s' "$IN" | jq -r '.exceeds_200k_tokens // false' 2>/dev/null)" = "true" ]; then
  OUT+=$(printf ' \033[38;5;203m[200k+]\033[0m')
fi

printf '%s' "$OUT"
