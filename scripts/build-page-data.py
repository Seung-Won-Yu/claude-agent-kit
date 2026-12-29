#!/usr/bin/env python3
"""Build assets/data.js for the project page.

The page shows real data only, so everything measurable is read from its source:
routing answers and token counts from docs/evaluations/results.json, and the
command rules from hooks/guard-dangerous-bash.py. The skill descriptions and
output outlines below are Korean summaries of each SKILL.md.

Usage: python3 scripts/build-page-data.py
"""
import ast
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# name: (what it does, sample request to show instead of the measured one, what you get)
SKILLS = {
    "문서와 보고": {
        "planning-document-writer": ("기획서, 요구사항, 화면 명세, IA, QA 문서를 용도에 맞는 형식으로 씁니다.", None,
                                     ["요구사항과 범위", "화면 명세", "정보 구조와 흐름", "정책과 예외", "확인 기준"]),
        "create-prd": ("정식 제품 요구사항 문서를 여덟 부분으로 씁니다.", None,
                       ["요약", "담당자", "배경", "목표", "대상 고객", "가치 제안", "해결 방안", "출시 계획"]),
        "status-report": ("주간·월간 현황을 경영진이 읽을 보고로 정리합니다.", None,
                          ["핵심 요약", "전체 상태", "핵심 지표", "이번 기간 성과", "진행 중인 일", "리스크와 이슈", "결정이 필요한 것"]),
        "risk-assessment": ("리스크를 찾아 가능성과 영향으로 순위를 매기고 대응을 붙입니다.", None,
                            ["가능성·영향 평가표", "리스크 등록부", "대응 방안과 담당"]),
        "release-notes": ("커밋과 티켓을 사용자가 읽을 출시 노트로 바꿉니다.", None,
                          ["새 기능", "개선", "수정"]),
        "documentation-and-adrs": ("나중에 유지보수할 사람을 위해 결정의 이유를 남깁니다.", None,
                                   ["상태와 날짜", "배경", "결정", "검토한 대안", "결과와 영향"]),
        "technical-writer": ("가이드, 튜토리얼, 온보딩 문서를 씁니다.", None,
                             ["개요", "사전 준비", "단계별 안내", "예상 결과", "문제 해결"]),
        "ax-consulting-planner": ("업무에 AI를 들이는 계획을 PoC 단위로 잡습니다.", None,
                                  ["목표 해석", "현재 상태와 빠진 정보", "AI 활용 후보", "먼저 할 PoC", "다음 행동과 담당", "리스크와 검증"]),
        "handoff": ("지금 대화를 다음 세션이 이어받을 문서로 줄입니다. 이름을 불러야 실행됩니다.", "/handoff",
                    ["지금까지의 내용", "이어서 할 일", "참고할 파일과 링크"]),
    },
    "조사": {
        "research-synthesizer": ("최신 자료를 찾아 출처와 함께 비교하고 하나를 추천합니다.", None,
                                 ["가장 나은 선택", "차선", "피하거나 미룰 것", "이유", "출처 링크"]),
        "research-report-writer": ("정식 조사 보고서와 벤치마크를 씁니다.", None,
                                   ["핵심 요약", "질문과 범위", "주요 발견", "근거 표", "비교 분석", "권고", "리스크와 미확인", "출처"]),
    },
    "설계와 구현": {
        "system-design": ("서비스 경계, 확장성, 데이터 흐름을 설계합니다.", None,
                          ["요구사항", "전체 구조도", "세부 설계", "확장과 안정성", "선택과 대가"]),
        "api-and-interface-design": ("API와 모듈 사이의 계약을 정합니다.", None,
                                     ["계약 정의", "오류 규칙", "경계 검증", "이름 규칙"]),
        "supabase-postgres-best-practices": ("Postgres 테이블, 인덱스, 마이그레이션을 설계하고 느린 쿼리를 고칩니다.", None,
                                     ["ERD", "테이블 정의", "관계와 외래 키", "인덱스와 근거", "올리고 내리는 마이그레이션"]),
        "security-and-hardening": ("인증, 권한, 비밀, 결제처럼 뚫리면 안 되는 곳을 점검하고 단단하게 합니다.", None,
                                   ["입력 검증", "권한 확인", "비밀 관리", "호출 제한", "점검 목록"]),
        "diagnosing-bugs": ("원인을 모르는 버그와 성능 저하를 재현부터 하고 좁혀 갑니다.", None,
                     ["재현과 근거", "좁혀 낸 원인", "허락받은 범위의 수정과 확인"]),
        "incremental-implementation": ("큰 변경을 확인 가능한 조각으로 나눠 구현합니다.", "결제 모듈을 새 구조로 단계별로 옮겨줘",
                                       ["가장 작은 조각 구현", "테스트", "동작 확인", "중간 정리", "다음 조각"]),
    },
    "화면": {
        "product-frontend-engineer": ("거친 아이디어를 동작하는 웹 제품까지 끌고 갑니다.", None,
                                      ["문제와 완료 기준", "흐름과 화면 상태", "동작하는 구현", "반응형·접근성 확인", "남은 불확실성"]),
        "frontend-ui-engineering": ("정해진 화면과 컴포넌트를 실서비스 품질로 구현합니다.", None,
                                    ["컴포넌트", "상태 처리", "테스트"]),
        "frontend-design-audit": ("기존 화면의 사용성 문제를 심각도 순으로 짚습니다. 고치지는 않습니다.", None,
                                  ["평가 범위", "심각도별 건수", "빨리 고칠 것", "문제와 위치", "잘된 점"]),
        "design-system": ("디자인 시스템을 점검하고, 문서로 남기고, 넓힙니다.", "버튼 컴포넌트들 이름이 제각각인데 점검해줘",
                          ["이름 일관성", "토큰 적용 범위", "컴포넌트 완성도", "우선 조치"]),
        "design-handoff": ("시안을 개발자가 바로 구현할 명세로 바꿉니다.", "이 시안 개발팀에 넘길 명세로 정리해줘",
                           ["개요", "레이아웃", "사용한 토큰", "컴포넌트", "상태와 상호작용", "반응형", "예외"]),
    },
    "요청 다듬기": {
        "intent-refiner": ("크고 막연한 요청을 목표와 확인할 조건으로 바꿉니다.", "예약 서비스 고도화해야 되는데 너가 알아서 지리게 해줘",
                           ["목표", "수준", "전문가의 방법", "근거"]),
    },
}

# Pinned third-party skills: Korean name, what it does. Source and commit come from the lock.
EXPERTS = {
    "디자인": {
        "better-layout": ("배치와 정렬", "시작선을 몇 개로 모으고, 묶음 간격과 읽는 순서를 바로잡습니다."),
        "better-typography": ("글자 다듬기", "크기 단계, 줄 간격, 자간, 줄바꿈을 한 체계로 맞춥니다."),
        "better-colors": ("색 구성", "팔레트와 색 이름을 역할대로 정리하고 대비를 잽니다."),
        "gridlines": ("정렬 실측", "화면에 안내선을 긋고 몇 px 어긋났는지 재서 맞춥니다."),
        "impeccable": ("완성도 점검", "공개 전에 화면을 비평하고 다듬습니다. 디자인 규칙도 문서로 뽑습니다."),
        "unslop": ("AI 티 걷기", "AI가 만든 티가 나는 화면을 그 제품만의 화면으로 고칩니다."),
        "hallmark": ("새 페이지", "새 페이지를 처음부터 디자인합니다. 이름을 불러야 실행됩니다."),
    },
    "3D": {
        "threejs-fundamentals": ("3D 장면", "Three.js로 장면, 카메라, 조명 틀을 세우고 정리합니다."),
        "threejs-shaders": ("3D 재질", "유리, 물결처럼 직접 짠 재질과 효과를 만듭니다."),
        "threejs-interaction": ("3D 조작", "3D 물체를 누르고, 집고, 돌리게 합니다."),
        "threejs-performance": ("3D 속도", "휴대폰에서도 버벅이지 않게 그리는 양과 메모리를 줄입니다."),
    },
    "움직임": {
        "emil-design-eng": ("등장과 누름", "요소 하나를 움직일지부터 정하고 곡선과 시간, 누르는 느낌까지 다듬습니다."),
        "choreograph": ("움직임 순서", "여러 요소가 함께 움직일 때 무엇이 먼저 가고 무엇이 멈춰 있을지 정합니다."),
        "gestures": ("끌기와 밀기", "손가락을 그대로 따라오고 중간에 다시 잡을 수 있는 조작을 만듭니다."),
        "mobile-native": ("휴대폰 감각", "입력창 확대, 잘리는 하단, 눌림 자국처럼 웹 티가 나는 곳을 고칩니다."),
        "improve-animations": ("움직임 고치기", "이미 있는 움직임에서 끊기거나 과한 곳을 찾아 고칩니다."),
        "gsap-core": ("GSAP 기초", "GSAP으로 움직이는 기본 문법과 움직임 줄이기 설정을 다룹니다."),
        "gsap-timeline": ("GSAP 순서", "여러 동작을 한 시간표에 올려 순서와 겹침을 맞춥니다."),
        "gsap-scrolltrigger": ("GSAP 스크롤", "스크롤에 맞춰 고정되고 바뀌는 장면을 만듭니다."),
        "gsap-plugins": ("GSAP 플러그인", "글자 쪼개기, 선 그리기, 위치 바꾸기 같은 효과를 붙입니다."),
        "gsap-react": ("GSAP과 React", "React 안에서 GSAP을 쓰고 깨끗이 정리하는 방법을 다룹니다."),
    },
    "React와 화면": {
        "react-best-practices": ("React 속도", "Vercel이 정리한 React·Next.js 성능 규칙을 적용합니다."),
        "composition-patterns": ("컴포넌트 설계", "옵션이 불어난 컴포넌트를 조립해서 쓰는 구조로 바꿉니다."),
        "react-view-transitions": ("화면 전환", "목록에서 상세로 이어지는 전환을 브라우저 기능으로 만듭니다."),
        "web-design-guidelines": ("UI 규칙 점검", "접근성과 입력, 초점 규칙을 어긴 줄을 찾아 줍니다."),
        "webapp-testing": ("브라우저 검사", "실제 브라우저를 띄워 흐름을 눌러 보고 화면을 남깁니다."),
    },
    "서버와 배포": {
        "codebase-design": ("모듈 설계", "코드 안의 경계를 다시 나눠 고치고 시험하기 쉽게 만듭니다."),
        "tdd": ("테스트 먼저", "실패하는 테스트를 먼저 쓰고 통과할 만큼만 구현합니다."),
        "performance-optimization": ("속도 개선", "먼저 재고, 가장 느린 곳부터 줄이고, 다시 잽니다."),
        "observability-and-instrumentation": ("로그와 알림", "운영 중인 서비스에서 무슨 일이 있었는지 보이게 합니다."),
        "ci-cd-and-automation": ("자동 배포", "검사를 통과해야만 배포되는 파이프라인을 만듭니다."),
        "shipping-and-launch": ("출시 점검", "배포 전 점검표, 단계 출시, 되돌리기 계획을 세웁니다."),
    },
    "기획": {
        "user-stories": ("유저 스토리", "기능을 백로그에 넣을 이야기와 인수 조건으로 쪼갭니다."),
        "test-scenarios": ("테스트 시나리오", "QA가 그대로 따라 할 수 있는 순서와 기대 결과를 씁니다."),
        "prioritization-frameworks": ("우선순위", "RICE, Kano, MoSCoW 가운데 맞는 방법으로 순서를 정합니다."),
        "grilling": ("집요한 질문", "계획에 정해지지 않은 것이 없어질 때까지 되묻습니다."),
    },
    "게임": {
        "game-feel": ("타격감", "화면 흔들림, 멈칫, 반동으로 때리는 맛을 냅니다."),
        "game-ui-ux": ("게임 화면", "체력바와 메뉴를 읽기 쉽고 패드로도 쓰기 좋게 짭니다."),
        "audio-design": ("게임 소리", "효과음이 되풀이되지 않게 하고, 음악을 상황에 맞춰 바꿉니다."),
        "puzzle": ("퍼즐 규칙", "늘 풀리는 판, 연쇄, 되돌리기를 규칙대로 만듭니다."),
    },
}
# Sample requests for experts without a measured one.
SAMPLES = {
    "threejs-fundamentals": "Three.js로 제품을 돌려 보는 3D 장면을 처음부터 만들어줘",
    "threejs-shaders": "3D 로고를 물결치는 유리 재질로 바꿔줘",
    "choreograph": "첫 화면에서 제목, 사진, 버튼이 한 흐름으로 들어오게 해줘",
    "emil-design-eng": "이 버튼에 어울리는 등장 애니메이션 하나 넣어줘",
    "improve-animations": "모달이 열리다 닫으면 뚝 끊겨. 지금 있는 애니메이션들 점검해서 고쳐줘",
    "impeccable": "이 화면 공개하기 전에 완성도 점검하고 다듬어줘",
    "hallmark": "/hallmark",
    "game-feel": "우리 게임 타격감이 밋밋해. 때릴 때 손맛 나게 해줘",
    "game-ui-ux": "게임 체력바랑 일시정지 메뉴를 다시 짜줘",
    "audio-design": "게임 발소리가 똑같이 반복돼서 거슬려. 전투 때 음악도 바뀌게 해줘",
    "puzzle": "매치3 퍼즐에서 못 푸는 판이 가끔 나와. 항상 풀리게 만들어줘",
    "gsap-core": "GSAP으로 카드가 차례로 떠오르게 해줘",
    "gsap-timeline": "GSAP으로 인트로 다섯 동작을 한 순서로 묶어줘",
    "gsap-plugins": "제목 글자가 하나씩 쪼개져 나타나게 GSAP으로 해줘",
    "gsap-react": "React 컴포넌트 안에서 GSAP이 두 번 실행돼. 고쳐줘",
    "react-best-practices": "이 Next.js 화면이 쓸데없이 다시 그려져. 줄여줘",
    "webapp-testing": "로그인부터 결제까지 브라우저로 눌러 보고 화면을 남겨줘",
    "codebase-design": "주문 모듈이 너무 얽혀 있어. 경계를 다시 나눠줘",
    "test-scenarios": "예약 취소 기능의 QA 테스트 시나리오를 써줘",
}
# Repository stars in thousands, 2026-12-29.
STARS = {
    "mattpocock/skills": 359, "anthropics/skills": 213, "addyosmani/agent-skills": 127, "emilkowalski/skills": 69,
    "vercel-labs/agent-skills": 36, "phuryn/pm-skills": 29, "greensock/gsap-skills": 20, "CloudAI-X/threejs-skills": 5.8,
    "jakubkrehel/skills": 14.7, "pritamux/gridlines": 0.293, "pbakaus/impeccable": 132, "heydamir/unslop": 34,
    "Nutlope/hallmark": 73, "gamedev-skills/awesome-gamedev-agent-skills": 19,
}

# Bins of the sorting machine. Agents win over skills; "none" means the main conversation.
BINS = ["문서", "조사", "설계", "화면", "파일", "되묻기", "위임", "직접"]
BIN_OF = {
    "unslop": 3, "web-design-guidelines": 3, "frontend-design:frontend-design": 3,
    "dataviz": 4, "anthropic-skills:docx": 4,
}
GROUP_BIN = {"문서와 보고": 0, "조사": 1, "설계와 구현": 2, "화면": 3, "요청 다듬기": 5}


def guard_rules():
    """Evaluate only the rule tables of the hook, not the script itself."""
    tree = ast.parse((ROOT / "hooks" / "guard-dangerous-bash.py").read_text(encoding="utf-8"))
    wanted = {"B", "SEP", "RM_RECURSIVE", "TMP_ROOTS", "rules", "whole_rules", "SENSITIVE", "TEMPLATE"}
    body = [n for n in tree.body if isinstance(n, ast.Assign) and getattr(n.targets[0], "id", "") in wanted]
    scope = {"re": re}
    exec(compile(ast.Module(body=body, type_ignores=[]), "guard-rules", "exec"), scope)
    return {
        "rules": [list(r) for r in scope["rules"]],
        "wholeRules": [list(r) for r in scope["whole_rules"]],
        "rmRecursive": scope["RM_RECURSIVE"],
        "tmpRoots": list(scope["TMP_ROOTS"]),
        "sensitive": scope["SENSITIVE"].pattern,
        "template": scope["TEMPLATE"].pattern,
    }


def main():
    results = json.loads((ROOT / "docs" / "evaluations" / "results.json").read_text(encoding="utf-8"))
    on_disk = {p.name for p in (ROOT / "skills").iterdir() if p.is_dir()}
    listed = {name for group in SKILLS.values() for name in group}
    if on_disk != listed:
        raise SystemExit(f"skill list differs from skills/: {sorted(on_disk ^ listed)}")

    bin_of = dict(BIN_OF)
    for group, skills in SKILLS.items():
        bin_of.update({name: GROUP_BIN[group] for name in skills})

    requests, measured = [], {}
    for row in results["routing"]:
        answer = row["answer"]
        skill, agent = answer["primary_skill"], answer["agent"]
        measured.setdefault(skill, row["prompt"])
        requests.append({
            "prompt": row["prompt"], "skill": skill, "agent": agent, "effect": answer["effect"],
            "confirm": answer["confirm_first"],
            "bin": 6 if agent != "none" else 7 if skill == "none" else bin_of[skill],
        })

    lock = json.loads((ROOT / "scripts" / "specialists.lock.json").read_text(encoding="utf-8"))
    named = {name for group in EXPERTS.values() for name in group}
    if named != set(lock):
        raise SystemExit(f"expert list differs from the lock: {sorted(named ^ set(lock))}")
    tried = json.loads((ROOT / "docs" / "evaluations" / "results-specialists.json").read_text(encoding="utf-8"))
    asked = {row["answer"]["primary_skill"]: row["prompt"] for row in tried["routing"] if all(row["checks"].values())}
    for name in ("web-design-guidelines", "unslop"):
        asked.setdefault(name, measured[name])
    experts = [{"group": group, "items": [
        {"name": name, "short": short, "does": does, "ask": asked.get(name) or SAMPLES[name], "repo": lock[name]["repo"],
         "url": f'https://github.com/{lock[name]["repo"]}/tree/{lock[name]["ref"]}/{lock[name]["path"]}',
         "stars": STARS[lock[name]["repo"]]}
        for name, (short, does) in skills.items()]} for group, skills in EXPERTS.items()]

    fixed = results["fixed_context"]
    data = {
        "bins": BINS,
        "requests": requests,
        "tally": [{"name": label, "correct": sum(checks), "total": len(checks), "items": [i for i, r in enumerate(results["routing"]) if key in r["checks"]], "key": key} for key, label, checks in (
            (key, label, [row["checks"][key] for row in results["routing"] if key in row["checks"]])
            for key, label in (("skill", "담당 스킬"), ("effect", "허용 범위"), ("agent", "맡길 에이전트"), ("confirm", "실행 전 확인")))],
        "context": {"full": fixed["full setup"], "noTools": fixed['no tools (--tools "")'],
                    "window": 1000000, "compact": 400000},
        "experts": experts,
        "skills": [{"group": group, "items": [
            {"name": name, "role": role, "prompt": sample or measured.get(name),
             "measured": not sample and name in measured, "output": output}
            for name, (role, sample, output) in skills.items()]} for group, skills in SKILLS.items()],
        "guard": guard_rules(),
    }
    out = ROOT / "assets" / "data.js"
    out.write_text("// Generated by scripts/build-page-data.py\nglobalThis.KIT_DATA = "
                   + json.dumps(data, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    counts = [sum(r["bin"] == i for r in requests) for i in range(len(BINS))]
    print(dict(zip(BINS, counts)), "rules", len(data["guard"]["rules"]))


if __name__ == "__main__":
    main()
