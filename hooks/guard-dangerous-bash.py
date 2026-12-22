#!/usr/bin/env python3
"""
PreToolUse(Bash) 훅 — 위험 명령 차단 (2026-10-02 판)

비가역 삭제, git 작업물 폐기, 의존성 변경, 시스템 설정, 원격 스크립트 실행,
민감 파일 쓰기를 차단하고 사용자에게 직접 실행(또는 확인 후 재시도)을 안내한다.
- 매칭 시 exit 2 로 차단 (stderr 가 Claude 에게 전달됨), 아니면 exit 0
- allow 규칙으로 사전 승인된 명령에도 실행된다 (하드 플로어)
- 2026-10-02 오차단 줄이기 (트랜스크립트 차단 56건 재생으로 확인한 유형):
  · 셸이 실행하지 않는 heredoc 본문(git commit -F -, python3 -, cat > 파일)은 검사에서 뺀다.
    sh/bash/zsh/ssh/source/eval 등으로 들어가는 heredoc, 따옴표 없는 태그에서 $( ) · ` 를 품은 본문은 그대로 검사.
  · git commit/tag 의 -m 메시지 본문은 뺀다 ($( ) · ` 를 품은 큰따옴표 메시지는 검사).
  · 규칙은 명령 단위(&& || ; | 줄바꿈)로 본다. 한 명령의 `git push` 와 다른 명령의 `-f` 가 엮이지 않게.
    원격 스크립트 파이프(curl | sh)만 전체 문자열로 본다.
  · rm -r 의 대상이 전부 임시 디렉토리(/tmp, /private/tmp, /var/folders) 아래 리터럴 경로면 허용.
등록: settings.json > hooks > PreToolUse, matcher "Bash"
이전판: guard-dangerous-bash.py.bak-20261002 (그 전: .bak-20261001)
"""
import json
import re
import sys

try:
    raw = sys.stdin.read()
    payload = json.loads(raw) if raw.strip() else {}
except (json.JSONDecodeError, ValueError):
    sys.exit(0)

if payload.get("tool_name") != "Bash":
    sys.exit(0)

cmd = str(payload.get("tool_input", {}).get("command", ""))
if not cmd.strip():
    sys.exit(0)

SHELL_SINKS = {"sh", "bash", "zsh", "dash", "ksh", "ssh", "source", ".", "eval", "xargs", "sudo", "exec", "env"}
HEREDOC = re.compile(r"<<-?\s*(['\"]?)([A-Za-z_][\w-]*)\1")
SUBST = re.compile(r"\$\(|`")


def strip_heredocs(text):
    """셸이 실행하지 않는 heredoc 본문을 지운다. 판단이 안 서면 원문 유지(보수적)."""
    lines = text.split("\n")
    out, i = [], 0
    while i < len(lines):
        line = lines[i]
        out.append(line)
        m = HEREDOC.search(line)
        if not m:
            i += 1
            continue
        before = re.split(r"&&|\|\||;|\|", line[: m.start()])[-1].strip().split()
        sink = before[0].rsplit("/", 1)[-1] if before else ""
        quoted, tag = bool(m.group(1)), m.group(2)
        end = next((j for j in range(i + 1, len(lines)) if lines[j].strip() == tag), None)
        expands = end is not None and not quoted and SUBST.search("\n".join(lines[i + 1:end]))
        if sink in SHELL_SINKS or end is None or expands:
            i += 1
            continue
        out.append(lines[end])
        i = end + 1
    return "\n".join(out)


def strip_commit_messages(text):
    def repl(m):
        msg = m.group(2)
        if msg.startswith('"') and SUBST.search(msg):
            return m.group(0)
        return m.group(1) + "MSG"
    return re.sub(
        r"(\bgit\s+(?:commit|tag)\b[^;&|\n]*?\s(?:-m|--message)(?:=|\s+))(\"(?:[^\"\\]|\\.)*\"|'[^']*')",
        repl, text, flags=re.S)


def norm(s):
    s = re.sub(r"\s+", " ", s)
    # git -C <경로> / --no-pager 는 떼고 본다 (우회 방지)
    return re.sub(r"\bgit (-C \S+ |--no-pager )+", "git ", s).strip()


text = strip_commit_messages(strip_heredocs(cmd.replace("\\\n", " ")))
normalized = norm(text)
segments = [s for s in (norm(p) for p in re.split(r"&&|\|\||;|\||\n", text)) if s]

TMP_ROOTS = ("/tmp/", "/private/tmp/", "/var/folders/", "/private/var/folders/")


def rm_targets_all_tmp(segment):
    toks = segment.split(" ")
    if "rm" not in toks:
        return False
    args = [t.strip("'\"") for t in toks[toks.index("rm") + 1:]
            if t and not t.startswith("-") and not re.fullmatch(r"\d?>>?\S*|&>\S*", t)]
    if not args:
        return False
    for a in args:
        if not a.startswith(TMP_ROOTS) or ".." in a or re.search(r"[*?$`~{]", a):
            return False
        if not next(a[len(r):] for r in TMP_ROOTS if a.startswith(r)).strip("/"):
            return False
    return True


B = r"(^|[\s;&|(`])"  # 명령 시작 경계
SEP = r"(?![-&|;])\S"  # 플래그·구분자가 아닌 첫 인자
RM_RECURSIVE = B + r"rm (?:-[a-zA-Z]+ |--\w+ )*?(?:-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)\b"

rules = [
    # 삭제
    (RM_RECURSIVE, "rm 재귀 삭제 차단: 폴더 삭제는 사용자 확인 필요"),
    (B + r"find\b.* -delete\b", "find -delete 차단: 일괄 삭제는 사용자 확인 필요"),
    (B + r"find\b.*-exec rm\b", "find -exec rm 차단: 일괄 삭제는 사용자 확인 필요"),
    # git 작업물·히스토리 손실
    (r"\bgit push\b.*( -f\b|--force\b|--force-with-lease\b|--delete\b| :[\w./-]+)",
     "git push 강제/원격 브랜치 삭제 차단: 사용자 확인 필요"),
    (r"\bgit reset\b.*--hard\b", "git reset --hard 차단: 작업물 손실 가능"),
    (r"\bgit clean\b.*-[a-zA-Z]*f", "git clean -f 차단: 추적되지 않은 파일 손실 가능"),
    (r"\bgit branch\b.*( -D\b|--delete --force)", "git branch -D 차단: 머지 안 된 브랜치 강제 삭제"),
    (r"\bgit checkout (-- |\.( |$)|-f\b|--force\b)", "git checkout -- 차단: 작업 변경 폐기는 사용자 확인 필요"),
    (r"\bgit restore\b(?!.*--staged)", "git restore 차단: 작업 변경 폐기는 사용자 확인 필요"),
    (r"\bgit restore\b.*(--worktree|\s-W\b)", "git restore --worktree 차단: 작업 변경 폐기"),
    (r"\bgit stash (drop|clear)\b", "git stash drop/clear 차단: 보관 변경 손실"),
    (r"\bgit worktree remove\b.*( -f\b|--force\b)", "git worktree remove --force 차단: 미커밋 변경 손실"),
    # 의존성 추가·제거 (전역 지침 §4)
    (B + r"(npm|yarn|pnpm) (uninstall|remove|rm|un)\b", "패키지 제거 차단: 의존성 변경은 사용자 확인 필요"),
    (B + r"(npm|pnpm) (install|i|add) (?:-\S+ )*" + SEP,
     "패키지 추가 차단: 의존성 변경은 사용자 확인 필요 (npm install / npm ci 단독 실행은 허용)"),
    (B + r"yarn add\b", "패키지 추가 차단: 의존성 변경은 사용자 확인 필요"),
    (B + r"pip3? install (?!.*(-r|--requirement) )(?!-e \.)(?:-\S+ )*" + SEP,
     "pip install <패키지> 차단: 의존성 변경은 사용자 확인 필요 (-r requirements, -e . 는 허용)"),
    (B + r"pip3? uninstall\b", "pip uninstall 차단: 의존성 제거는 사용자 확인 필요"),
    (B + r"brew (install|uninstall|remove|rm|reinstall|upgrade)\b",
     "brew 설치/제거 차단: 시스템 의존성 변경은 사용자 확인 필요"),
    # 시스템
    (B + r"sudo\b", "관리자 권한 명령 차단: 사용자가 직접 실행"),
    (B + r"(shutdown|reboot|halt)\b", "시스템 종료/재시작 차단"),
    (B + r"(pkill|killall)\b", "프로세스 일괄 종료 차단: 다른 앱이 꺼질 수 있어 사용자 확인 필요"),
    (B + r"(launchctl (load|unload|bootstrap|bootout|remove)|crontab (-r|-e)|defaults write)\b",
     "시스템 서비스·스케줄러·설정 변경 차단"),
    (B + r"(chmod -R|chown -R|chmod (-\S+ )*[0-7]*777)\b", "chmod/chown 재귀·777 차단"),
    (B + r"dd .*of=/dev/", "dd of=/dev/... 차단: 디스크 덮어쓰기"),
    (B + r"mkfs\b", "mkfs 차단: 파일시스템 포맷"),
    (B + r"docker (system prune|volume (rm|prune)|rm -f|rmi -f)\b", "docker 일괄 삭제 차단"),
    (B + r"gh (repo delete|release delete|api\b.*(-X|--method) DELETE)", "gh 삭제성 호출 차단"),
]
# 파이프를 넘나드는 규칙은 전체 문자열로 본다
whole_rules = [
    (r"\b(curl|wget)\b[^|]*\| ?(sudo )?(sh|bash|zsh|python3?|node)\b",
     "원격 스크립트 파이프 실행 차단: 내용을 먼저 확인"),
]


def block(reason):
    sys.stderr.write(f"[guard-dangerous-bash] {reason}\n")
    sys.stderr.write(f"[guard-dangerous-bash] 차단된 명령: {cmd}\n")
    sys.stderr.write("[guard-dangerous-bash] 사용자에게 확인받고 직접 실행하세요.\n")
    sys.exit(2)


for pattern, reason in whole_rules:
    if re.search(pattern, normalized):
        block(reason)

for seg in segments:
    for pattern, reason in rules:
        if re.search(pattern, seg):
            if pattern == RM_RECURSIVE and rm_targets_all_tmp(seg):
                continue
            block(reason)

# 민감 파일에 대한 Bash 쓰기 (Write/Edit 훅 우회 방지).
# 쓰기 대상 토큰만 검사한다: 리다이렉트 다음 토큰, tee 인자, cp/mv/install/sed -i 의 마지막 인자.
SENSITIVE = re.compile(
    r"(\.env(\.[\w-]+)?$|/\.claude/settings(\.local)?\.json$|/\.ssh/|/\.aws/|/\.gnupg/|/\.kube/|/\.docker/config\.json$"
    r"|\.netrc$|id_rsa|id_ed25519|id_ecdsa|(^|/)credentials(\.\w+)?$|(^|/)secrets?\.(json|ya?ml|toml|env)$"
    r"|\.(pem|key|p12|pfx|keystore|jks)$)"
)
TEMPLATE = re.compile(r"\.env\.(example|sample|template)$")


def write_targets(segment):
    toks = segment.split(" ")
    out = []
    for i, t in enumerate(toks):
        if re.fullmatch(r"\d?>>?|&>>?", t) and i + 1 < len(toks):
            out.append(toks[i + 1])
        elif re.fullmatch(r"\d?>>?[^&\s].*", t):  # >file 처럼 붙여 쓴 경우
            out.append(re.sub(r"^\d?>>?", "", t))
    head = next((t for t in toks if t and not re.fullmatch(r"\w+=\S*", t)), "")
    args = [t for t in toks[1:] if t and not t.startswith("-")]
    if head == "tee":
        out += args
    elif head in ("cp", "mv", "install") and args:
        out.append(args[-1])
    elif head == "sed" and any(t.startswith("-i") for t in toks) and args:
        out.append(args[-1])
    return [t.strip("'\"") for t in out]


for seg in segments:
    for target in write_targets(seg):
        if TEMPLATE.search(target):
            continue
        if SENSITIVE.search(target):
            block(f"민감 파일 쓰기 차단({target}): 비밀·설정 파일은 사용자 확인 필요")

sys.exit(0)
