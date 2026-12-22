#!/usr/bin/env python3
"""
PreToolUse(Write|Edit|MultiEdit) 훅 — 민감/시스템 경로 쓰기 차단
비밀 파일·자격증명·시스템 설정 덮어쓰기를 막고 사용자 확인을 요구한다.
- 매칭 시 exit 2 로 차단 (stderr 가 Claude 에게 전달됨)
- 매칭 없으면 exit 0
등록: settings.json > hooks > PreToolUse, matcher "Write|Edit|MultiEdit"
"""
import json
import os
import re
import sys

try:
    raw = sys.stdin.read()
    payload = json.loads(raw) if raw.strip() else {}
except (json.JSONDecodeError, ValueError):
    sys.exit(0)

if payload.get("tool_name") not in ("Write", "Edit", "MultiEdit"):
    sys.exit(0)

path = str(payload.get("tool_input", {}).get("file_path", ""))
if not path:
    sys.exit(0)

# 절대경로·홈 확장으로 정규화
expanded = os.path.expanduser(os.path.expandvars(path))
norm = os.path.normpath(expanded)
base = os.path.basename(norm)
home = os.path.expanduser("~")

# 허용 예외: 커밋용 템플릿
if base in (".env.example", ".env.sample", ".env.template"):
    sys.exit(0)

# (정규식, 사유) — 파일명 또는 전체경로 대상
rules = [
    (r"(^|/)\.env(\.|$)", "비밀 환경파일(.env) 쓰기 차단"),
    (r"\.(pem|key|p12|pfx|keystore|jks)$", "키/인증서 파일 쓰기 차단"),
    (r"(^|/)(id_rsa|id_ed25519|id_dsa|id_ecdsa)(\.|$)", "SSH 개인키 쓰기 차단"),
    (r"(^|/)\.(ssh|aws|gnupg|kube|docker)/", "시스템 자격증명 디렉토리 쓰기 차단"),
    (r"(^|/)(credentials|secrets?)(\.[a-z]+)?$", "자격증명/시크릿 파일 쓰기 차단"),
    (r"(^|/)\.netrc$", ".netrc 쓰기 차단"),
]

# ~/.claude/settings.json 계열 보호 (프로젝트 .claude/settings 는 허용)
if norm == os.path.join(home, ".claude", "settings.json") or \
   norm == os.path.join(home, ".claude", "settings.local.json"):
    sys.stderr.write("[guard-sensitive-writes] 전역 설정(~/.claude/settings.json) 쓰기 차단: 확인 필요\n")
    sys.stderr.write(f"[guard-sensitive-writes] 대상: {path}\n")
    sys.stderr.write("[guard-sensitive-writes] 사용자에게 확인받고 진행하세요.\n")
    sys.exit(2)

for pattern, reason in rules:
    if re.search(pattern, norm):
        sys.stderr.write(f"[guard-sensitive-writes] {reason}: 확인 필요\n")
        sys.stderr.write(f"[guard-sensitive-writes] 대상: {path}\n")
        sys.stderr.write("[guard-sensitive-writes] 사용자에게 확인받고 진행하세요.\n")
        sys.exit(2)

sys.exit(0)
