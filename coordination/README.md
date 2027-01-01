# MAIN과 Fork의 작업 방식

1. [배정표](ASSIGNMENTS.md)에서 담당을 찾고 [경로](OWNERSHIP.md)와 [협의 대상](DEPENDENCIES.md)을 확인한다. 작업 공간은 기본 저장소 옆 `OpenSpring-forks/<코드>`에 둔다.
2. 별도 세션은 해당 디렉터리를 작업 루트로 연다. 예를 들어 C는 `fork/C`에서 [작업서](tasks/C.md)를 읽고 [인계서](handoffs/C.md)에 시작 기준 SHA와 작업 ID를 남긴다. 같은 코드를 동시에 두 세션이 맡지 않는다.
3. MAIN이 각 작업 공간의 인계서와 실제 변경을 읽는다. 서로 다른 Git 작업 공간의 파일은 자동으로 동기화되지 않는다. [통합 절차](INTEGRATION.md)에 따라 반영한다.
4. [진행 현황](STATUS.md)과 [전체 목록](../TASKS.md), [기존 기능 점검](AUDIT.md), [운영 원칙](DECISIONS.md)을 함께 확인한다.

TODO는 검증 대기, READY는 착수 가능, IN_PROGRESS는 진행 중, BLOCKED는 외부 조건 대기다. REVIEW는 인계, TESTING은 통합 검증, DONE은 구현·검증 완료, DEPLOYED는 운영 확인, EXCLUDED는 의도적 제외다.
