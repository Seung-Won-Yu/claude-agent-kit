# 스킬 목록

이 저장소에 들어 있는 스킬 23개입니다. "담당"은 각 스킬 설명의 첫 문장입니다. 어떤 요청이 어느 스킬로 가는지는 `CLAUDE.md` §7이 정합니다. 따로 설치하는 스킬은 [external-skills.md](external-skills.md)에 있습니다.

| 스킬 | 담당 | 호출 |
| --- | --- | --- |
| `api-and-interface-design` | Design or review an API, module boundary, type contract, REST endpoint, or GraphQL schema. | 자동 |
| `ax-consulting-planner` | Plan AI transformation or AX consulting: AI 도입/전환, 업무 자동화, agent adoption, PoC, roadmap, architecture, ROI, and delivery planning for a business workflow. | 자동 |
| `create-prd` | Create or review a formal Product Requirements Document. | 자동 |
| `design-handoff` | Generate developer handoff specs from a design. | 자동 |
| `design-system` | Audit, document, or extend your design system. | 자동 |
| `diagnosing-bugs` | Diagnose a hard bug, crash, flaky failure or performance regression through a tight reproduction loop; fix only when the user asked for a fix. | 자동 |
| `documentation-and-adrs` | Record an architectural decision, tradeoff, public-API change, or repository convention as an ADR or focused engineering document. | 자동 |
| `frontend-design-audit` | Audit an existing frontend, component, flow, or live site and prioritize UI/UX improvements. | 자동 |
| `frontend-ui-engineering` | Implement a specified interface, component, layout, interaction, or state flow at production quality. | 자동 |
| `handoff` | Compact the current conversation into a handoff document for another agent to pick up. | 이름 |
| `incremental-implementation` | Implement a substantial general code change in thin, testable slices when no narrower skill owns it. | 자동 |
| `intent-refiner` | Turns a rough or quality-only request into a concrete target before substantial work - the goal behind the task, who uses the result, the methods a top professional would use, and what evidence shows it is right. | 자동 |
| `planning-document-writer` | Choose and draft a formal planning or handoff artifact when the type is ambiguous or multi-part: 기획서, 요구사항/기능/화면 명세, IA, user flow, QA/UAT, policy, or development plan. | 자동 |
| `product-frontend-engineer` | Plan, design, implement, and verify a working web product or substantial frontend feature from rough intent. | 자동 |
| `release-notes` | Create user-facing release notes or changelogs from tickets, PRDs, commits, or shipped work, organized by features, improvements, and fixes. | 자동 |
| `research-report-writer` | Research and draft a formal sourced report, benchmark, market/technical analysis, literature review, trend report, or decision memo. | 자동 |
| `research-synthesizer` | Research current facts, tools, libraries, markets, or documentation on the web and synthesize cited comparisons or recommendations. | 자동 |
| `risk-assessment` | Identify, rank, and mitigate operational risks for a project, vendor, process, or decision. | 자동 |
| `security-and-hardening` | Review or harden auth, permissions, secrets, tenant isolation, payments, webhooks, sensitive data, or untrusted input. | 자동 |
| `status-report` | Generate a project status report with KPIs, risks, decisions needed and next priorities. | 자동 |
| `supabase-postgres-best-practices` | Design or change a Postgres database: tables, column types, constraints, indexes, migrations, RLS, slow queries, connections and locks. | 자동 |
| `system-design` | Design or evaluate whole-system architecture, service boundaries, scaling, reliability, data flow, and major tradeoffs. | 자동 |
| `technical-writer` | Write structured technical documentation such as user guides, how-to articles, architecture docs, onboarding, tutorials, API explanations, or knowledge-base content. | 자동 |

"이름"은 사용자가 `/스킬이름`을 입력할 때만 실행된다는 뜻입니다.

## 에이전트

| 에이전트 | 모델 · effort | 담당 |
| --- | --- | --- |
| `locator` | Haiku · low | 여러 파일을 훑는 위치 찾기. `file:line` 목록만 반환 |
| `quick-edit` | Sonnet · low | 범위가 확정된 1~2파일 편집 |
| `verifier` | Sonnet · medium | 테스트·린트·타입체크·빌드·브라우저 흐름 검증 |
| `reviewer-deep` | Opus · high | 고위험 변경의 정확성·회귀·보안 심층 리뷰 |
