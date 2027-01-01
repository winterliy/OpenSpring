# F · 코드박스

[공통 규칙](../../AGENTS.md)과 [결정 사항](../DECISIONS.md)을 읽고 `fork/F`에서 작업한다. 선행 협의 대상은 없다. 독립적인 검증부터 진행할 수 있다.

수정 범위는 `runner.ts`, `runner.css`, `compiler.worker.ts`, `js.worker.ts`, `sql.worker.ts`, `playground.ts`, `modules/F/` 및 [내 인계서](../handoffs/F.md)다. 신규 기능과 테스트는 `modules/F/`에 둔다. 공통 화면 연결·마이그레이션 적용은 MAIN에 요청한다.

- OS-F-001 · 언어별 입력·인자·다중 테스트·파일 결과 비교
- OS-F-002 · 다중 파일과 의존성 고정 후 재실행
- OS-F-003 · HTML·CSS·React 격리와 실행 중단·시간 제한 검증

[전체 작업 목록](../../TASKS.md)에서 최신 상태를 확인한다. 완료 기준별로 성공·실패 사례와 재현 명령을 인계한다.
