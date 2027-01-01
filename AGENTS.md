# OpenSpring 에이전트 규칙

- 모든 세션에서 일반 Chrome 실행과 사용자 브라우저 연결을 금지한다. 브라우저 자동화는 MAIN에서만 Playwright 전용 Chromium Headless Shell로 실행한다. Fork와 하위 에이전트는 비브라우저 검사만 수행한다.

이 지침은 하위 에이전트에도 적용한다. 구조 분석에는 codebase-memory 스킬을 사용하고 색인에서 빠진 항목은 소스와 테스트로 확인한다.

- MAIN은 사용자 지정 총괄 세션이다. 브랜치명으로 MAIN 권한을 얻을 수 없다.
- Fork는 현재 경로와 `git branch --show-current`를 확인하고 `coordination/tasks/담당코드.md`와 `coordination/OWNERSHIP.md`의 범위에서만 구현하고 테스트한다. 다른 사람의 변경을 되돌리거나 덮어쓰지 않는다.
- Fork와 그 하위 에이전트는 Git 상태와 diff만 조회하고 스테이징·커밋·푸시·PR·병합·배포·운영 DB 변경을 하지 않는다. 공통 파일 요청과 SQL 초안은 본인 인계서 또는 전용 모듈에 둔다.
- MAIN만 각 인계서를 검토하고 변경을 통합한다. [운영 결정](coordination/DECISIONS.md)과 [통합 절차](coordination/INTEGRATION.md)를 따른다. 비밀값과 개인 정보를 저장소에 넣지 않는다.
- MAIN은 모든 커밋과 수정 커밋에서 기존의 다른 트레일러를 보존하고 마지막 빈 줄 뒤에 아래 네 줄을 순서대로 정확히 한 번만 둔다.

```
Co-authored-by: Claude <noreply@anthropic.com>
Co-authored-by: Codex <noreply@openai.com>
Co-authored-by: winterliy <154217661+winterliy@users.noreply.github.com>
Co-authored-by: jaehyun <ano701.main@gmail.com>
```
