# Z · 통합 품질

[공통 규칙](../../AGENTS.md)과 [결정 사항](../DECISIONS.md)을 읽고 `fork/Z`에서 작업한다. 선행 협의 대상은 없다. 독립적인 검증부터 진행할 수 있다.

수정 범위는 `scripts/studio-test.mjs`, `scripts/runner-test.mjs`, `modules/Z/` 및 [내 인계서](../handoffs/Z.md)다. 신규 기능과 테스트는 `modules/Z/`에 둔다. 공통 화면 연결·마이그레이션 적용은 MAIN에 요청한다.

- OS-Z-001 · 핵심 흐름별 회귀 검사 및 브라우저 차이 기록
- OS-Z-002 · 성능 기준·실패 재현 절차와 기능 문서 검증

[전체 작업 목록](../../TASKS.md)에서 최신 상태를 확인한다. 완료 기준별로 성공·실패 사례와 재현 명령을 인계한다.
