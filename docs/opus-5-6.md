# Opus 5.6 기준으로 정한 것

2026-12-22에 공식 문서로 확인한 내용과, 그에 따라 이 설정에서 고른 값입니다. 확인하지 못한 것은 끝에 따로 적었습니다.

## 확인한 사실

| 항목 | 내용 | 출처 |
| --- | --- | --- |
| 모델 | Opus 5.6과 Sonnet 5.6은 2026-12-21 출시. 컨텍스트 1M, 최대 출력 128K, 가격은 5.5와 같음 | [모델 개요](https://platform.claude.com/docs/en/models/overview) |
| effort 기본값 | Claude Code에서 Opus 5.6·Sonnet 5.6·Haiku 5.5의 기본값은 medium. low부터 max까지 다섯 단계 지원 | [모델 설정](https://code.claude.com/docs/en/model-config.md) |
| 모델 별칭 | `opus`는 Opus 5.6, `sonnet`은 Sonnet 5.6, `haiku`는 Haiku 5.5 | [모델 설정](https://code.claude.com/docs/en/model-config.md) |
| 내장 에이전트 | `general-purpose`, `Explore`, `Plan`은 부모 대화의 모델을 상속 | [서브에이전트](https://code.claude.com/docs/en/sub-agents.md) |
| 에이전트 머리말 | `model`과 `effort`를 에이전트별로 지정할 수 있음 | [서브에이전트](https://code.claude.com/docs/en/sub-agents.md) |
| 스킬 노출 | `disable-model-invocation: true`인 스킬은 설명이 컨텍스트에 실리지 않고 호출할 때 본문을 읽음 | [스킬](https://code.claude.com/docs/en/skills.md) |
| 모델별 설정 | `modelSettings`의 값이 최상위 값보다 우선. 5.5용으로 저장한 effort와 자동 압축 창은 5.6으로 넘어가지 않음 | [설정 참조](https://code.claude.com/docs/en/settings-reference.md), [변경 이력](https://code.claude.com/docs/en/changelog.md) |
| 문체 규칙 | Opus 5.6은 "문법을 버리고 짧게" 같은 규칙을 글자 그대로 따라 글이 읽기 어려워짐. 해당 규칙은 지우도록 권고 | [Opus 5.6 프롬프트 작성](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6) |
| 지침 파일 크기 | `CLAUDE.md`는 파일당 200줄 미만을 목표로 권고 | [메모리](https://code.claude.com/docs/en/memory.md) |

## 이 설정에서 고른 값

- **effort.** Opus 5.6은 medium에서 시작하고 어려운 작업만 high로 올립니다. "깊이 생각해" 같은 문구로 사고량을 조절하지 않습니다.
- **에이전트.** `locator`는 Haiku·low, `quick-edit`는 Sonnet·low, `verifier`는 Sonnet·medium, `reviewer-deep`는 Opus·high입니다. 메인 모델을 상속하는 내장 에이전트는 전용 에이전트로 안 되는 복합 작업에만 씁니다.
- **자동 압축.** `claude-opus-5-6`과 `claude-sonnet-5-6`에 `autoCompactWindow` 400000을 따로 넣습니다.
- **문체.** 전역 지침에 문법을 줄이는 규칙을 두지 않습니다. "서론·맺음말·재요약 금지, 결론 먼저"처럼 구성에 관한 규칙만 남깁니다.
- **지침 크기.** `CLAUDE.md`는 123줄입니다.
- **스킬별 effort는 쓰지 않음.** 스킬 머리말에도 `effort`를 넣을 수 있지만, 대화 도중 effort가 바뀌면 프롬프트 캐시가 무효가 될 수 있어 긴 세션에서 비용이 늘 수 있습니다. effort는 독립된 컨텍스트에서 도는 에이전트에만 지정했습니다.

## 확인하지 못한 것

- Team 요금제 주간 한도에서 Opus 5.6이 다른 모델과 다르게 계산되는지. 공식 문서에 수치와 가중치가 없습니다.
- `modelSettings`에 항목이 없는 모델에 최상위 `autoCompactWindow`가 적용되는지. 명시한 문장을 찾지 못해 5.6 항목을 따로 넣었습니다.
- 스킬 머리말의 `effort`가 스킬이 끝난 뒤에도 유지되는지.
- 이 설정이 응답 품질을 얼마나 바꾸는지. [2026-12-29 실측](evaluations/2026-12-29.md)에서 요청 보정의 전후를 견줬지만 요청마다 1~3번씩이라 참고만 할 수 있습니다.
