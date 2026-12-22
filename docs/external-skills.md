# 외부 스킬

이 저장소에 파일을 넣지 않은 스킬입니다. 각자 관리하는 곳에서 따로 설치하고, 여기서는 어떤 일에 쓰는지와 다른 스킬과의 경계만 정합니다.

## 커밋을 고정해 설치하는 2개

```bash
python3 scripts/install-specialists.py
python3 scripts/install-specialists.py --apply
```

로그인한 GitHub CLI가 필요합니다. [고정 목록](../scripts/specialists.lock.json)에 커밋과 파일별 SHA-256이 있고, 설치기는 해시가 맞는 파일만 씁니다. 받은 파일을 실행하지 않습니다.

| 스킬 | 담당 | 출처 |
| --- | --- | --- |
| `web-design-guidelines` | UI 코드를 Vercel 웹 인터페이스 규칙에 대조해 `file:line`으로 보고 | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/web-design-guidelines) |
| `react-best-practices` | React·Next.js 성능 규칙. 관련 규칙만 참고 | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-best-practices), MIT |

`web-design-guidelines`는 2026-11-09 이후 판부터 규칙을 스킬 안에 고정해 담습니다. 그 전 판은 실행할 때마다 GitHub에서 규칙을 받아 따랐으므로 옛 판을 쓰고 있다면 갱신하세요.

## 각자 설치하는 디자인 스킬

`CLAUDE.md` §7은 프론트 작업의 주인 스킬을 먼저 정하고, 아래 스킬은 빈 부분에만 하나를 덧붙이도록 정합니다.

| 스킬 | 담당 | 호출 | 출처·라이선스 |
| --- | --- | --- | --- |
| `impeccable` | 기존 화면의 시각 완성도 점검·다듬기, DESIGN.md 추출 | 자동 | [pbakaus/impeccable](https://github.com/pbakaus/impeccable), Apache-2.0 |
| `unslop` | AI가 만든 티가 나는 기존 화면을 실제로 고치기 | 자동 | [heydamir.design/unslop](https://heydamir.design/unslop), CC-BY-4.0 |
| `emil-design-eng` | 누름 반응·호버·전환 같은 움직임 판단 | 자동 | [emilkowalski/skills](https://github.com/emilkowalski/skills) |
| `choreograph` | 여러 요소가 함께 움직이는 순서 | 자동 | [emilkowalski/skills](https://github.com/emilkowalski/skills) |
| `review-animations` | 움직임 코드 검토 | 이름 | [emilkowalski/skills](https://github.com/emilkowalski/skills) |
| `ask-emil` | 위 스킬 중 무엇을 쓸지 고르기 | 이름 | [emilkowalski/skills](https://github.com/emilkowalski/skills) |
| `hallmark` | 새 페이지를 처음부터 디자인 | 이름 | 스킬 폴더의 LICENSE 참고 |
| `hairline-create` | 선으로 그린 인터랙티브 그림 | 이름 | `@lucasmarkes/hairline` |
| `hairline-adopt` | 기존 SVG를 같은 방식으로 바꾸기 | 이름 | `@lucasmarkes/hairline` |
| `astryx` | Astryx 디자인 시스템을 쓰는 React 프로젝트 | 이름 | `astryx` 명령 |
| `21st` | 21st 컴포넌트 찾기·가져오기 | 이름 | `@21st-dev/cli`, API 키 필요 |
| `21st-ai` | 21st AI로 UI 초안 만들기 | 이름 | `@21st-dev/cli`, API 키 필요 |
| `gpt-image` | ChatGPT 구독으로 이미지 생성·편집 | 자동 | 개인 설치본 |

"이름"은 사용자가 `/스킬이름`을 입력할 때만 실행된다는 뜻입니다.

## 이름으로만 부르는 스킬을 목록에서 빼기

Claude Code는 설치된 스킬의 설명을 매 세션 컨텍스트에 싣습니다. 스킬 머리말에 `disable-model-invocation: true`를 넣으면 설명이 실리지 않고 `/이름`으로 부를 때만 본문을 읽습니다. 위 표에서 호출이 "이름"인 스킬 가운데 상류 머리말에 이 값이 없는 6개에 넣어 줍니다.

```bash
python3 scripts/tune-external-skills.py
python3 scripts/tune-external-skills.py --apply
```

이 설정에서 사용자 스킬 설명 합계는 10,822자였고, 그중 이 6개가 2,747자였습니다. 스킬을 갱신하면 머리말이 상류 값으로 돌아가므로 갱신한 뒤 다시 실행합니다.

Impeccable 설치기는 전역 `settings.json`에 훅 세 개(세션 시작, 파일 편집 후, 응답 종료)를 넣습니다. 이 설정은 그 훅을 전역에서 빼고, 디자인 작업을 하는 프로젝트에서만 `/impeccable hooks on`으로 켭니다.
