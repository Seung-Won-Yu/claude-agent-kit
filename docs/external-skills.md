# 외부 스킬

이 저장소에 파일을 넣지 않은 스킬입니다. 설치할 때 각 저장소의 정해 둔 커밋에서 받아 오고, 여기서는 어떤 일에 쓰는지와 다른 스킬과의 경계만 정합니다.

## 커밋을 고정해 설치하는 40개

```bash
python3 scripts/install-specialists.py                      # 확인만
python3 scripts/install-specialists.py --apply              # 모두 이 목록의 버전으로 맞추기
python3 scripts/install-specialists.py --apply --missing    # 없는 것만 설치
python3 scripts/install-specialists.py --apply gestures     # 하나만 설치
```

`scripts/install.sh`가 셋째 명령을 대신 실행하므로, 처음 설치할 때는 따로 할 일이 없습니다. GitHub 로그인은 필요 없습니다. 이미 있던 스킬을 바꿀 때는 먼저 백업 폴더로 옮깁니다. [고정 목록](../scripts/specialists.lock.json)에 커밋과 파일별 SHA-256이 있고, 설치기는 해시가 맞는 파일만 씁니다. 스킬 설명은 매 세션 컨텍스트에 실리므로 대부분 짧은 설명으로 바꿔 씁니다.

### 디자인

| 스킬 | 담당 | 출처 |
| --- | --- | --- |
| `better-layout` | 공통 시작선, 묶음 간격, 읽는 순서, 화면 크기별 배치 | [jakubkrehel/skills](https://github.com/jakubkrehel/skills/tree/0c1a63218beb7600046ab5e8b5bd6b6518468a36/skills/better-layout), MIT |
| `better-typography` | 글자 크기 단계, 줄 간격, 자간, 줄바꿈 | [jakubkrehel/skills](https://github.com/jakubkrehel/skills/tree/0c1a63218beb7600046ab5e8b5bd6b6518468a36/skills/better-typography), MIT |
| `better-colors` | 팔레트, 역할별 색 이름, 대비 측정 | [jakubkrehel/skills](https://github.com/jakubkrehel/skills/tree/2c72762dbc0c87b787ee4ec3e8c9de2579e57c5a/skills/better-colors), MIT |
| `gridlines` | 렌더된 화면에 안내선을 그어 어긋난 px을 재고 수정 | [pritamux/gridlines](https://github.com/pritamux/gridlines/tree/ae393199f0adcc1e09fec3f916444b03bf721d15/skills/gridlines), MIT |
| `impeccable` | 기존 화면의 시각 완성도 점검과 다듬기, DESIGN.md 추출. 에이전트 5개가 함께 옴 | [pbakaus/impeccable](https://github.com/pbakaus/impeccable/tree/0e1a11e3f501388468b5d9949534f95a45dbb554/.claude/skills/impeccable), Apache-2.0 |
| `unslop` | AI가 만든 티가 나는 기존 화면을 실제로 고치기 | [heydamir/unslop](https://github.com/heydamir/unslop/tree/86c7e48a902b3ebab404a79489efdf16ae068773/skills/unslop), CC-BY-4.0 |
| `hallmark` | 새 페이지를 처음부터 디자인. 이름을 불러야 실행 | [Nutlope/hallmark](https://github.com/Nutlope/hallmark/tree/04977e15f3dfd6ee4b74c887dac3eb52665d6c92/skills/hallmark), MIT |

`gridlines`는 Playwright가 필요합니다. `better-*` 본문은 같은 저장소의 다른 스킬(`better-ui`, `better-accessibility` 등)을 언급하지만 설치하지 않았고, 그 몫은 `emil-design-eng`와 `web-design-guidelines`가 맡습니다.

### 움직임

| 스킬 | 담당 | 출처 |
| --- | --- | --- |
| `emil-design-eng` | 요소 하나를 움직일지부터 정하고 도구, 곡선, 시간, 끝나는 방식까지 구현합니다. 버튼 반응과 팝오버 같은 세부도 맡습니다. | [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/3ee2f065beba5b627beba0217d79d17b9c2a8423/skills/emil-design-eng), MIT |
| `choreograph` | 여러 요소가 함께 움직일 때 무엇이 먼저 가고 무엇이 멈춰 있을지 정합니다. | [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/3ee2f065beba5b627beba0217d79d17b9c2a8423/skills/choreograph), MIT |
| `gestures` | 손가락을 그대로 따라오고 중간에 다시 잡을 수 있는 조작을 만듭니다. | [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/3ee2f065beba5b627beba0217d79d17b9c2a8423/skills/gestures), MIT |
| `mobile-native` | 입력창 확대, 잘리는 하단, 눌림 자국처럼 웹 티가 나는 곳을 고칩니다. | [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/3ee2f065beba5b627beba0217d79d17b9c2a8423/skills/mobile-native), MIT |
| `improve-animations` | 이미 있는 움직임에서 끊기거나 과한 곳을 찾아 고칩니다. | [emilkowalski/skills](https://github.com/emilkowalski/skills/tree/3ee2f065beba5b627beba0217d79d17b9c2a8423/skills/improve-animations), MIT |
| `gsap-core` | GSAP으로 움직이는 기본 문법과 움직임 줄이기 설정을 다룹니다. | [greensock/gsap-skills](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760/skills/gsap-core), MIT |
| `gsap-timeline` | 여러 동작을 한 시간표에 올려 순서와 겹침을 맞춥니다. | [greensock/gsap-skills](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760/skills/gsap-timeline), MIT |
| `gsap-scrolltrigger` | 스크롤에 맞춰 고정되고 바뀌는 장면을 만듭니다. | [greensock/gsap-skills](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760/skills/gsap-scrolltrigger), MIT |
| `gsap-plugins` | 글자 쪼개기, 선 그리기, 위치 바꾸기 같은 효과를 붙입니다. | [greensock/gsap-skills](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760/skills/gsap-plugins), MIT |
| `gsap-react` | React 안에서 GSAP을 쓰고 깨끗이 정리하는 방법을 다룹니다. | [greensock/gsap-skills](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760/skills/gsap-react), MIT |

### 3D

| 스킬 | 담당 | 출처 |
| --- | --- | --- |
| `threejs-fundamentals` | Three.js로 장면, 카메라, 조명 틀을 세우고 정리합니다. | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills/tree/9dd1234d3a3bbc23be6d0d46bce63c2962b940c6/skills/threejs-fundamentals), MIT |
| `threejs-shaders` | 유리, 물결처럼 직접 짠 재질과 효과를 만듭니다. | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills/tree/9dd1234d3a3bbc23be6d0d46bce63c2962b940c6/skills/threejs-shaders), MIT |
| `threejs-interaction` | 3D 물체를 누르고, 집고, 돌리게 합니다. | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills/tree/9dd1234d3a3bbc23be6d0d46bce63c2962b940c6/skills/threejs-interaction), MIT |
| `threejs-performance` | 휴대폰에서도 버벅이지 않게 그리는 양과 메모리를 줄입니다. | [CloudAI-X/threejs-skills](https://github.com/CloudAI-X/threejs-skills/tree/9dd1234d3a3bbc23be6d0d46bce63c2962b940c6/skills/threejs-performance), MIT |

### React와 화면

| 스킬 | 담당 | 출처 |
| --- | --- | --- |
| `react-best-practices` | Vercel이 정리한 React·Next.js 성능 규칙을 적용합니다. | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-best-practices), 스킬 머리말에 MIT |
| `composition-patterns` | 옵션이 불어난 컴포넌트를 조립해서 쓰는 구조로 바꿉니다. | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/composition-patterns), 스킬 머리말에 MIT |
| `react-view-transitions` | 목록에서 상세로 이어지는 전환을 브라우저 기능으로 만듭니다. | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/react-view-transitions), 스킬 머리말에 MIT |
| `web-design-guidelines` | 접근성과 입력, 초점 규칙을 어긴 줄을 찾아 줍니다. | [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills/tree/18e8440f8e9eebe072fe1617bf19af957e942a97/skills/web-design-guidelines), 라이선스 표기 없음 |
| `webapp-testing` | 실제 브라우저를 띄워 흐름을 눌러 보고 화면을 남깁니다. | [anthropics/skills](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/webapp-testing), 폴더의 LICENSE.txt |

### 서버와 배포

| 스킬 | 담당 | 출처 |
| --- | --- | --- |
| `codebase-design` | 코드 안의 경계를 다시 나눠 고치고 시험하기 쉽게 만듭니다. | [mattpocock/skills](https://github.com/mattpocock/skills/tree/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/engineering/codebase-design), MIT |
| `tdd` | 실패하는 테스트를 먼저 쓰고 통과할 만큼만 구현합니다. | [mattpocock/skills](https://github.com/mattpocock/skills/tree/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/engineering/tdd), MIT |
| `performance-optimization` | 먼저 재고, 가장 느린 곳부터 줄이고, 다시 잽니다. | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills/tree/702dac3bb2282d8c88c003acb15070e21331cd08/skills/performance-optimization), MIT |
| `observability-and-instrumentation` | 운영 중인 서비스에서 무슨 일이 있었는지 보이게 합니다. | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills/tree/6d9652ef3c1d10676d2bd61284e66c86cd3c6b41/skills/observability-and-instrumentation), MIT |
| `ci-cd-and-automation` | 검사를 통과해야만 배포되는 파이프라인을 만듭니다. | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills/tree/6d9652ef3c1d10676d2bd61284e66c86cd3c6b41/skills/ci-cd-and-automation), MIT |
| `shipping-and-launch` | 배포 전 점검표, 단계 출시, 되돌리기 계획을 세웁니다. | [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills/tree/6d9652ef3c1d10676d2bd61284e66c86cd3c6b41/skills/shipping-and-launch), MIT |

### 기획

| 스킬 | 담당 | 출처 |
| --- | --- | --- |
| `user-stories` | 기능을 백로그에 넣을 이야기와 인수 조건으로 쪼갭니다. | [phuryn/pm-skills](https://github.com/phuryn/pm-skills/tree/9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef/pm-execution/skills/user-stories), MIT |
| `test-scenarios` | QA가 그대로 따라 할 수 있는 순서와 기대 결과를 씁니다. | [phuryn/pm-skills](https://github.com/phuryn/pm-skills/tree/9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef/pm-execution/skills/test-scenarios), MIT |
| `prioritization-frameworks` | RICE, Kano, MoSCoW 가운데 맞는 방법으로 순서를 정합니다. | [phuryn/pm-skills](https://github.com/phuryn/pm-skills/tree/9af7bfd0bc47fdad43c2eaa7a43cd13918e7aaef/pm-execution/skills/prioritization-frameworks), MIT |
| `grilling` | 계획에 정해지지 않은 것이 없어질 때까지 되묻습니다. | [mattpocock/skills](https://github.com/mattpocock/skills/tree/6634aff3416b6cd9cc6ac825ab68349096ff35eb/skills/productivity/grilling), MIT |

### 게임

| 스킬 | 담당 | 출처 |
| --- | --- | --- |
| `game-feel` | 화면 흔들림, 멈칫, 반동으로 때리는 맛을 냅니다. | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/07bce98d05ba2a91b191a1e5fc543d9ea53dc6d1/skills/disciplines/game-feel), Apache-2.0 |
| `game-ui-ux` | 체력바와 메뉴를 읽기 쉽고 패드로도 쓰기 좋게 짭니다. | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/07bce98d05ba2a91b191a1e5fc543d9ea53dc6d1/skills/disciplines/game-ui-ux), Apache-2.0 |
| `audio-design` | 효과음이 되풀이되지 않게 하고, 음악을 상황에 맞춰 바꿉니다. | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/07bce98d05ba2a91b191a1e5fc543d9ea53dc6d1/skills/disciplines/audio-design), Apache-2.0 |
| `puzzle` | 늘 풀리는 판, 연쇄, 되돌리기를 규칙대로 만듭니다. | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills/tree/07bce98d05ba2a91b191a1e5fc543d9ea53dc6d1/skills/genres/puzzle), Apache-2.0 |

저장소 별 수(2026-12-29): mattpocock/skills 359k, anthropics/skills 213k, pbakaus/impeccable 132k, addyosmani/agent-skills 127k, Nutlope/hallmark 73k, emilkowalski/skills 69k, vercel-labs/agent-skills 36k, heydamir/unslop 34k, phuryn/pm-skills 29k, greensock/gsap-skills 20k, gamedev-skills/awesome-gamedev-agent-skills 19k, jakubkrehel/skills 14.7k, CloudAI-X/threejs-skills 5.8k, pritamux/gridlines 293. 여러 스킬이 든 저장소의 합계이며 스킬 하나의 인기를 뜻하지 않습니다.

고를 때 본 것: 불러오는 즉시 명령을 실행하는 구문, 외부 전송, 숨은 문자, 실행 파일. 정규식 검사와 본문 확인이며 보안 감사는 아닙니다. 설치기는 받은 파일을 실행하지 않습니다. 아래 스킬에는 그 스킬을 쓸 때 도는 실행 파일이 들어 있습니다.

| 스킬 | 실행 파일이 하는 일 |
| --- | --- |
| `webapp-testing` | 파이썬 4개. 로컬 서버를 띄우고 브라우저를 조작 |
| `gridlines` | 자바스크립트 2개. 브라우저로 화면을 재고 결과를 저장 |
| `unslop` | 자바스크립트 4개. 화면을 저장하고 바뀐 과정을 영상으로 만듦 |
| `impeccable` | 처음 쓸 때 점검 프로그램(약 24MB)을 `~/.impeccable/`에 내려받아 실행 |
| `hallmark` | 이미지 생성과 훅 설치 스크립트 포함. 사용자가 그 기능을 고를 때만 실행 |

## 직접 설치하는 스킬

| 스킬 | 담당 | 이유 |
| --- | --- | --- |
| `gpt-image` | ChatGPT 구독으로 이미지 생성·편집 | [GENEXIS-AI/gpt-image-skill](https://github.com/GENEXIS-AI/gpt-image-skill). 라이선스 표시가 없어 설치 목록에 넣지 않음. Node.js 22 이상, Codex CLI, ChatGPT 로그인이 따로 필요 |

```bash
git clone https://github.com/GENEXIS-AI/gpt-image-skill.git ~/.local/share/gpt-image-skill
ln -s ~/.local/share/gpt-image-skill/gpt-image ~/.claude/skills/gpt-image
```

## 넣지 않은 것

| 후보 | 이유 |
| --- | --- |
| [shadcn](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn) | 스킬을 불러오는 순간 `npx shadcn@latest`를 내려받아 실행. shadcn/ui를 쓰는 프로젝트에서만 직접 설치 |
| [archify](https://github.com/tt-a1i/archify) | 실행 파일이 500개가 넘고 전역 지침 파일을 고침 |
| [diagram-design](https://github.com/cathrynlavery/diagram-design) | 스크립트 15,000줄과 별도 첫 설정이 필요. 도표는 기존 스킬로 충분 |
| [ui-ux-pro-max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill), [taste-skill](https://github.com/Leonxlnx/taste-skill) | `impeccable`·`unslop`·`hallmark`와 역할이 겹침. taste-skill은 응답이 끝날 때마다 검사 스크립트를 돌리는 훅도 포함 |
| [superpowers](https://github.com/obra/superpowers) | 작업 방식 전체를 바꿔 이 설정의 라우터와 부딪힘 |

## 세션 목록에 실리는 설명 줄이기

Claude Code는 설치된 스킬의 설명을 매 세션 컨텍스트에 싣습니다. 아래 명령은 이름으로만 부르는 `hallmark`에 `disable-model-invocation: true`를 넣고, `unslop`의 긴 설명을 짧게 바꿉니다.

`scripts/install.sh`도 이 명령을 실행합니다.

```bash
python3 scripts/tune-external-skills.py
python3 scripts/tune-external-skills.py --apply
```

이 환경의 사용자 스킬 64개 설명은 합쳐 12,416자이고, 그중 세션에 실리는 것은 12,078자입니다. 스킬을 갱신하면 머리말이 원래 값으로 돌아가므로 다시 실행합니다.

Impeccable의 자체 설치기는 전역 `settings.json`에 훅 세 개(세션 시작, 파일 편집 후, 응답 종료)를 넣습니다. 이 저장소는 자체 설치기를 쓰지 않고 스킬 폴더와 에이전트만 복사하므로 훅이 걸리지 않습니다. 디자인 작업을 하는 프로젝트에서만 `/impeccable hooks on`으로 켭니다.
