# Claude Agent Kit

Claude Code를 Claude Opus 5.6 기준으로 쓰는 개인 전역 설정입니다. 한국어로 거칠게 요청해도 맞는 스킬 하나가 일을 맡고, 매 턴 다시 읽히는 컨텍스트는 작게 유지하는 것이 목표입니다. 기획·문서·조사·개발을 두루 다루는 PMO 업무에 맞춰져 있습니다.

[소개 페이지](https://seung-won-yu.github.io/claude-agent-kit/) · [설치](#설치) · [Opus 5.6 실측](docs/evaluations/2026-12-22.md)

같은 사람이 만든 [Codex Agent Kit](https://github.com/Seung-Won-Yu/codex-agent-kit)의 Claude Code 쪽 짝입니다. 구조를 옮긴 것이 아니라 Claude Code가 제공하는 기능(스킬 머리말, 서브에이전트 모델·effort, 훅, 모델별 설정)에 맞춰 따로 짰습니다.

## 무엇이 들어 있나

| 경로 | 내용 |
| --- | --- |
| `CLAUDE.md` | 전역 지침 8개 절. 언어, 권한 상한, 요청 보정, 스킬·에이전트 라우팅, 세션 위생 |
| `skills/` | 스킬 23개. 문서·조사 11, 설계·구현 6, 프론트·디자인 5, 요청 보정 1 |
| `agents/` | 서브에이전트 4개. 일의 크기에 맞춰 모델과 effort를 고정 |
| `hooks/` | 위험한 셸 명령과 민감한 파일 쓰기를 막는 `PreToolUse` 훅 2개 |
| `config/` | `settings.json` 표본과 상태 줄 스크립트 |
| `scripts/` | 설치, 외부 스킬 고정 설치, 스킬 노출 조정, 일관성 검사, 라우팅 실측 |
| `docs/` | [스킬 목록](docs/skill-catalog.md), [외부 스킬](docs/external-skills.md), [Opus 5.6 기준으로 정한 것](docs/opus-5-6.md), [실측](docs/evaluations/2026-12-22.md) |
| `index.html`, `assets/` | 소개 페이지 |

## 동작 방식

1. **요청 해석.** 의도(조회, 진단, 제안, 수정 등)와 허용된 최대 효과를 먼저 정합니다. "봐줘", "원인만"은 읽기 전용으로 둡니다.
2. **보정은 필요할 때만.** 해석에 따라 결과가 갈릴 때만 `intent-refiner`로 한 번 정리하고 같은 턴에 진행합니다.
3. **주인 스킬 하나.** `CLAUDE.md` §7의 표에서 가장 좁은 스킬 하나가 내용을 맡습니다. 다른 스킬은 파일 형식 변환이나 검증처럼 빈 부분에만 붙습니다.
4. **위임은 크기에 맞게.** 위치 찾기는 Haiku, 작은 편집과 검증은 Sonnet, 고위험 리뷰만 Opus가 맡습니다.
5. **검증 후 보고.** 산출물 크기에 비례해 확인하고, 확인하지 못한 것은 보고에 적습니다.

## 컨텍스트를 줄이는 장치

비용 대부분은 출력이 아니라 긴 컨텍스트를 매 턴 다시 읽는 데서 나옵니다. 이 설정이 쓰는 장치는 다음과 같습니다.

| 장치 | 효과 |
| --- | --- |
| 이름으로만 부르는 스킬에 `disable-model-invocation: true` | 스킬 설명이 세션 목록에 실리지 않음. 이 환경에서 사용자 스킬 설명 10,822자 중 2,844자가 빠짐 |
| `locator` 에이전트(Haiku, effort low) | 여러 파일을 훑는 위치 찾기가 메인 컨텍스트 밖에서 돌고 `file:line` 목록만 돌아옴 |
| `quick-edit`(Sonnet, low), `verifier`(Sonnet, medium) | 내장 `general-purpose`·`Explore`·`Plan`은 메인 모델을 상속하므로, 반복 작업은 모델을 고정한 에이전트로 보냄 |
| `modelSettings`의 `autoCompactWindow` 400000 | Opus 5.6·Sonnet 5.6에 따로 지정. 5.5용으로 저장한 값은 5.6으로 넘어가지 않음 |
| 디자인 점검 훅을 전역에서 제외 | 문서용 HTML을 고칠 때 디자인 점검 결과가 끼어들지 않음 |
| 문체 규칙 없음 | "문법을 버리고 짧게" 같은 규칙은 Opus 5.6이 글자 그대로 따라 글이 읽기 어려워지므로 넣지 않음 |

수치의 근거와 공식 문서 링크는 [docs/opus-5-6.md](docs/opus-5-6.md)에 있습니다.

## Opus 5.6 실측

`claude-opus-5-6`에서 화면 없이 실행해 쟀습니다. 자세한 방법과 한계는 [실측 보고서](docs/evaluations/2026-12-22.md)에 있습니다.

| 측정 | 결과 |
| --- | ---: |
| 한국어 요청 28건에서 담당 스킬·에이전트·허용 범위·확인 여부가 모두 기대와 같은 요청 | 28/28 |
| 채점 항목 일치 | 38/38 |
| 세션을 열 때 먼저 깔리는 분량 | 48,608토큰 |
| 그중 도구 정의를 뺀 분량 | 12,580토큰 |

고정 분량의 약 74%는 Claude Code 내장 도구 정의입니다. 그래서 지침과 스킬 목록을 줄이는 효과는 작고, 긴 탐색을 메인 대화 밖 에이전트로 보내는 쪽이 비용에 더 크게 작용합니다. 기대값은 이 설정을 만든 쪽이 정한 자기 채점이며, 설정 전후를 비교한 실험은 아닙니다.

## 설치

macOS와 Claude Code가 필요합니다. 기존 파일은 지우지 않고 `~/.claude/backups/claude-agent-kit-<시각>/`으로 옮긴 뒤 설치합니다.

```bash
git clone https://github.com/Seung-Won-Yu/claude-agent-kit.git
cd claude-agent-kit
./scripts/install.sh
```

설치기는 `CLAUDE.md`, 스킬, 에이전트, 훅, 상태 줄 스크립트를 복사합니다. `settings.json`은 쓰지 않습니다. [config/settings.sample.json](config/settings.sample.json)을 보고 필요한 항목을 직접 합치세요. 표본의 권한 목록은 읽기 위주 명령만 허용합니다.

외부 스킬은 따로 설치합니다.

```bash
python3 scripts/install-specialists.py --apply
python3 scripts/tune-external-skills.py --apply
```

첫 명령은 커밋과 해시를 고정한 2개를 받습니다. 둘째 명령은 이미 설치된 이름 호출 전용 스킬을 세션 목록에서 뺍니다. 자세한 내용은 [docs/external-skills.md](docs/external-skills.md)에 있습니다.

지침과 스킬 변경은 새 세션부터 적용됩니다.

## 검사

```bash
python3 scripts/validate.py
```

스킬·에이전트 머리말, `CLAUDE.md` §7이 가리키는 이름이 실제로 있는지, 개인 경로가 남아 있지 않은지 확인합니다. 네트워크나 모델을 쓰지 않습니다.

## 라이선스

직접 쓴 지침·에이전트·훅·스크립트와, 다른 곳에서 가져와 고친 스킬이 섞여 있습니다. 스킬 폴더에 `LICENSE.txt`나 `SOURCE.md`가 있으면 그 파일이 해당 폴더에 적용됩니다. [NOTICE.md](NOTICE.md)를 참고하세요.
