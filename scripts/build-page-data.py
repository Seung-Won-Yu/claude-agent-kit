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

# name: (what it does, sample request when none was measured, what you get)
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
        "database-schema-designer": ("테이블, 인덱스, 마이그레이션을 설계합니다.", None,
                                     ["ERD", "테이블 정의", "관계와 외래 키", "인덱스와 근거", "올리고 내리는 마이그레이션"]),
        "security-and-hardening": ("인증, 권한, 비밀, 결제처럼 뚫리면 안 되는 곳을 점검하고 단단하게 합니다.", None,
                                   ["입력 검증", "권한 확인", "비밀 관리", "호출 제한", "점검 목록"]),
        "diagnose": ("원인을 모르는 버그와 성능 저하를 근거로 좁혀 갑니다.", None,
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
        "intent-refiner": ("해석에 따라 결과가 갈릴 때만 요청을 한 번 정리합니다.", None,
                           ["원하는 결과와 용도", "산출물", "완료 조건", "핵심 가정"]),
    },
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

    fixed = results["fixed_context"]
    data = {
        "bins": BINS,
        "requests": requests,
        "tally": [{"name": label, "correct": sum(checks), "total": len(checks), "items": [i for i, r in enumerate(results["routing"]) if key in r["checks"]], "key": key} for key, label, checks in (
            (key, label, [row["checks"][key] for row in results["routing"] if key in row["checks"]])
            for key, label in (("skill", "담당 스킬"), ("effect", "허용 범위"), ("agent", "맡길 에이전트"), ("confirm", "실행 전 확인")))],
        "context": {"full": fixed["full setup"], "noTools": fixed['no tools (--tools "")'],
                    "window": 1000000, "compact": 400000},
        "skills": [{"group": group, "items": [
            {"name": name, "role": role, "prompt": measured.get(name) or sample,
             "measured": name in measured, "output": output}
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
