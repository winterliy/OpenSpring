# C · Spring Writer

[공통 규칙](../../AGENTS.md)과 [결정 사항](../DECISIONS.md)을 읽고 `fork/C`에서 작업한다. 선행 협의 대상은 A 담당자다. 독립적인 검증부터 진행할 수 있다.

수정 범위는 `authoring.ts`, `studio-tools.ts`, `studio.css`, `modules/C/` 및 [내 인계서](../handoffs/C.md)다. 신규 기능과 테스트는 `modules/C/`에 둔다. 공통 화면 연결·마이그레이션 적용은 MAIN에 요청한다.

- OS-C-001 · 블록 단위 이동과 실행 취소 후 원문 보존
- OS-C-002 · 선택 영역 밖까지 시각 편집 및 .ispr 왕복
- OS-C-003 · 문법 자동완성·오류 위치·수정 제안

[전체 작업 목록](../../TASKS.md)에서 최신 상태를 확인한다. 완료 기준별로 성공·실패 사례와 재현 명령을 인계한다.
