# Claude Agent Kit

[![소개 페이지 첫 화면. 말은 대충 해도 일은 제자리로](assets/cover-glass.jpg)](https://seung-won-yu.github.io/claude-agent-kit/)

Claude Code를 Claude Opus 5.6 기준으로 쓰는 개인 전역 설정입니다. 한국어로 거칠게 요청해도 맞는 스킬 하나가 일을 맡고, 매 턴 다시 읽히는 컨텍스트는 작게 유지하는 것이 목표입니다. 기획·문서·조사·개발을 두루 다루는 PMO 업무에 맞춰져 있습니다.

[소개 페이지](https://seung-won-yu.github.io/claude-agent-kit/) · [설치](#설치) · [Opus 5.6 실측](docs/evaluations/2026-12-29.md)

## 무엇이 들어 있나

| 경로 | 내용 |
| --- | --- |
| `CLAUDE.md` | 전역 지침 8개 절. 언어, 권한 상한, 요청 보정, 스킬·에이전트 라우팅, 세션 위생 |
| `skills/` | 스킬 23개. 문서·조사 11, 설계·구현 6, 프론트·디자인 5, 요청 보정 1. 설치할 때 [전문가 스킬 40개](docs/external-skills.md)가 함께 들어옴 |
| `agents/` | 서브에이전트 4개. 일의 크기에 맞춰 모델과 effort를 고정 |
| `hooks/` | 위험한 셸 명령과 민감한 파일 쓰기를 막는 `PreToolUse` 훅 2개 |
| `config/` | `settings.json` 표본과 상태 줄 스크립트 |
| `scripts/` | 설치, 외부 스킬 고정 설치, 스킬 노출 조정, 일관성 검사, 라우팅 실측, 소개 페이지 데이터·글꼴·구슬 그림 생성 |
| `docs/` | [스킬 목록](docs/skill-catalog.md), [외부 스킬](docs/external-skills.md), [Opus 5.6 기준으로 정한 것](docs/opus-5-6.md), [실측](docs/evaluations/2026-12-29.md) |
| `index.html`, `assets/` | [소개 페이지](#소개-페이지) |

## 동작 방식

1. **요청 해석.** 의도(조회, 진단, 제안, 수정 등)와 허용된 최대 효과를 먼저 정합니다. "봐줘", "원인만"은 읽기 전용으로 둡니다.
2. **목표와 확인할 조건.** "이 에러 고쳐줘"는 "앱이 같은 원인으로 다시 꺼지지 않게"로 듣습니다. "전문가처럼"은 말투가 아니라 전문가의 자료·방법·도구를 쓰라는 말로 듣습니다. 크고 막연한 일일 때만 `intent-refiner`가 기준을 정하고, 무엇을 만들지가 비어 있으면 후보를 보여 주고 고르게 합니다.
3. **주인 스킬 하나.** `CLAUDE.md` §7의 표에서 가장 좁은 스킬 하나가 내용을 맡습니다. 다른 스킬은 파일 형식 변환이나 검증처럼 빈 부분에만 붙습니다.
4. **위임은 크기에 맞게.** 위치 찾기는 Haiku, 작은 편집과 검증은 Sonnet, 고위험 리뷰만 Opus가 맡습니다.
5. **검증 후 보고.** 처음에 정한 조건을 실행 결과나 화면으로 맞춰 보고, 확인하지 못한 것은 보고에 적습니다.

## 컨텍스트를 줄이는 장치

비용 대부분은 출력이 아니라 긴 컨텍스트를 매 턴 다시 읽는 데서 나옵니다. 이 설정이 쓰는 장치는 다음과 같습니다.

| 장치 | 효과 |
| --- | --- |
| 이름으로만 부르는 스킬에 `disable-model-invocation: true` | 스킬 설명이 세션 목록에 실리지 않음. 긴 외부 스킬 설명은 짧게 바꿔, 스킬 64개의 설명이 세션마다 12,078자 |
| `locator` 에이전트(Haiku, effort low) | 여러 파일을 훑는 위치 찾기가 메인 컨텍스트 밖에서 돌고 `file:line` 목록만 돌아옴 |
| `quick-edit`(Sonnet, low), `verifier`(Sonnet, medium) | 내장 `general-purpose`·`Explore`·`Plan`은 메인 모델을 상속하므로, 반복 작업은 모델을 고정한 에이전트로 보냄 |
| `modelSettings`의 `autoCompactWindow` 400000 | Opus 5.6·Sonnet 5.6에 따로 지정. 5.5용으로 저장한 값은 5.6으로 넘어가지 않음 |
| 디자인 점검 훅을 전역에서 제외 | 문서용 HTML을 고칠 때 디자인 점검 결과가 끼어들지 않음 |
| 문체 규칙 없음 | "문법을 버리고 짧게" 같은 규칙은 Opus 5.6이 글자 그대로 따라 글이 읽기 어려워지므로 넣지 않음 |

수치의 근거와 공식 문서 링크는 [docs/opus-5-6.md](docs/opus-5-6.md)에 있습니다.

## Opus 5.6 실측

`claude-opus-5-6`에서 화면 없이 실행해 쟀습니다. 자세한 방법과 한계는 [실측 보고서](docs/evaluations/2026-12-29.md)에 있습니다. 전문가 스킬 줄은 2026-12-23, 나머지는 2026-12-29 값입니다.

| 측정 | 결과 |
| --- | ---: |
| 한국어 요청 28건에서 담당 스킬·에이전트·허용 범위·확인 여부가 모두 기대와 같은 요청 | 28/28 |
| 채점 항목 일치 | 38/38 |
| 전문가 스킬용 요청 20건에서 담당 스킬이 기대와 같은 요청 | 20/20 |
| 2026-12-29에 새로 넣거나 바꾼 스킬 6개의 요청에서 담당 스킬이 기대와 같은 요청 | 6/6 |
| 세션을 열 때 먼저 깔리는 분량 | 54,587토큰 |
| 도구를 모두 껐을 때의 분량 | 30,655토큰 |

고정 분량의 약 44%는 도구를 켤 때 함께 들어옵니다. 대화가 길어지면 그 대화 전체를 매번 다시 읽으므로, 긴 탐색은 메인 대화 밖 에이전트로 보냅니다. 기대값은 이 설정을 만든 쪽이 정한 자기 채점입니다.

요청 보정을 바꾸기 전과 후의 결과물도 견줘 봤습니다. 작고 분명한 작업에서는 차이가 없었고, 크고 막연한 작업에서는 기능이 조금 더 채워지는 대신 시간이 약 32%, 비용이 약 38% 늘었습니다. 요청마다 1~3번씩만 돌린 값입니다.

## 설치

macOS와 Claude Code가 필요합니다. 기존 파일은 지우지 않고 `~/.claude/backups/claude-agent-kit-<시각>/`으로 옮긴 뒤 설치합니다.

```bash
git clone https://github.com/Seung-Won-Yu/claude-agent-kit.git
cd claude-agent-kit
./scripts/install.sh
```

이 명령 하나로 들어오는 것은 다음과 같습니다.

- `CLAUDE.md`, 스킬 23개, 에이전트 4개, 훅 2개, 상태 줄 스크립트
- [전문가 스킬 40개](docs/external-skills.md). 디자인, 3D, 움직임, React, 서버·배포, 기획, 게임을 맡습니다. GitHub의 정해 둔 커밋에서 받고, 파일 해시가 맞을 때만 씁니다. 이미 있는 스킬은 그대로 둡니다.
- `settings.json`. **없을 때만** [표본](config/settings.sample.json)으로 새로 만듭니다. 이미 있으면 건드리지 않으므로, 표본을 보고 직접 합쳐야 안전 훅과 자동 압축이 켜집니다. 표본의 권한 목록은 파일 읽기·편집과 자주 쓰는 조회·검사·빌드 명령을 묻지 않고 허용합니다.
- 플러그인 `frontend-design`, `eli5`. `settings.json`을 새로 만들었고 터미널에서 `claude` 명령이 될 때만 설치합니다.

전문가 스킬과 플러그인을 빼려면 `./scripts/install.sh --kit-only`로 실행합니다.

### 다른 컴퓨터로 옮길 때

위 명령을 새 컴퓨터에서 실행하면 됩니다. 다음은 따라오지 않으니 직접 해야 합니다.

- Claude Code와 GitHub 로그인
- `gpt-image` 스킬과 ChatGPT 로그인. [받는 명령](docs/external-skills.md#직접-설치하는-스킬)
- 프로젝트별 메모리(`~/.claude/projects/`)와 대화 기록
- 플러그인이 설치되지 않았다면 아래 네 줄

```bash
claude plugin marketplace add anthropics/claude-plugins-official
claude plugin marketplace add anthropics/claude-plugins-community
claude plugin install frontend-design@claude-plugins-official
claude plugin install eli5@claude-community
```

### 최신으로 맞추기

```bash
git pull
./scripts/install.sh
python3 scripts/install-specialists.py --apply
```

마지막 줄은 이미 있는 전문가 스킬까지 이 저장소가 정한 버전으로 바꿉니다. Windows에서는 시험하지 않았습니다.

지침과 스킬 변경은 새 세션부터 적용됩니다.

## 검사

```bash
python3 scripts/validate.py
```

스킬·에이전트 머리말, `CLAUDE.md` §7이 가리키는 이름이 실제로 있는지, 개인 경로가 남아 있지 않은지 확인합니다. 네트워크나 모델을 쓰지 않습니다.

## 소개 페이지

[![전문가 스킬 40개. 묶음마다 색 블록 하나, 스킬마다 유리구슬 하나](assets/cover-experts.jpg)](https://seung-won-yu.github.io/claude-agent-kit/#experts)

`index.html` 한 장입니다. 외부 라이브러리 없이 WebGL2로 유리구슬과 글자를 그리고, 3D를 쓸 수 없는 브라우저에는 정지 화면을 보여 줍니다. 화면의 수치와 명령 규칙은 저장소의 실측 결과와 훅에서 뽑습니다.

```bash
python3 scripts/build-page-data.py                      # 실측 결과나 훅 규칙을 바꾼 뒤
# 페이지 글을 바꾼 뒤 (fonttools, brotli 필요)
python3 scripts/build-font.py --sans PretendardVariable.woff2 --display Paperlogy-8ExtraBold.woff2 --mono JetBrainsMono-Variable.woff2
node scripts/render-marbles.mjs                          # 전문가 스킬 묶음을 바꾼 뒤 (Chrome, Node 22)
python3 -m http.server                                  # http://localhost:8000 에서 확인
```

## 라이선스

직접 쓴 지침·에이전트·훅·스크립트와, 다른 곳에서 가져와 고친 스킬이 섞여 있습니다. 스킬 폴더에 `LICENSE.txt`나 `SOURCE.md`가 있으면 그 파일이 해당 폴더에 적용됩니다. [NOTICE.md](NOTICE.md)를 참고하세요.

Codex용 설정은 [Codex Agent Kit](https://github.com/Seung-Won-Yu/codex-agent-kit)에 따로 있습니다.
