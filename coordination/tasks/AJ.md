# AJ · 서비스 연결

[공통 규칙](../../AGENTS.md)과 [결정 사항](../DECISIONS.md)을 읽고 `fork/AJ`에서 작업한다. 선행 협의 대상은 없다. 독립적인 검증부터 진행할 수 있다.

수정 범위는 `catalog.ts`, `directory.ts`, `modules/AJ/` 및 [내 인계서](../handoffs/AJ.md)다. 신규 기능과 테스트는 `modules/AJ/`에 둔다. 공통 화면 연결·마이그레이션 적용은 MAIN에 요청한다.

- OS-AJ-001 · 공통 서비스 모델과 계정별 데이터 경계 테스트
- OS-AJ-002 · INAZINA Workspace·NARU 이동 및 공개 경로 실패 시 대체
- OS-AJ-003 · GitHub 런타임 의존성과 Supabase 이관 잔여물 점검

[전체 작업 목록](../../TASKS.md)에서 최신 상태를 확인한다. 완료 기준별로 성공·실패 사례와 재현 명령을 인계한다.
