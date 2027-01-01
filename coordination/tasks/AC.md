# AC · 계정 보호

[공통 규칙](../../AGENTS.md)과 [결정 사항](../DECISIONS.md)을 읽고 `fork/AC`에서 작업한다. 선행 협의 대상은 없다. 독립적인 검증부터 진행할 수 있다.

수정 범위는 `account.ts`, `login.ts`, `login.css`, `settings.ts`, `scripts/member-test.mjs`, `modules/AC/` 및 [내 인계서](../handoffs/AC.md)다. 신규 기능과 테스트는 `modules/AC/`에 둔다. 공통 화면 연결·마이그레이션 적용은 MAIN에 요청한다.

- OS-AC-001 · 이메일 선인증·복구와 관리자 전용 경로 회귀 검사
- OS-AC-002 · 기기별 로그인 기록과 세션 해제·2단계 인증
- OS-AC-003 · 개인정보센터·약관·계정 삭제·내보내기 점검

[전체 작업 목록](../../TASKS.md)에서 최신 상태를 확인한다. 완료 기준별로 성공·실패 사례와 재현 명령을 인계한다.
