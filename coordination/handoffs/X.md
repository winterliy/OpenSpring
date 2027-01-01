# X · 신고·중재


## OS-X-001 · REVIEW · 8abaec8

- 작업 공간 `OpenSpring-forks/X`, 브랜치 `fork/X`. 기존 미착수 기록은 위에 보존했다.
- 하위 검토자 `/root/reviewx`는 기존 wiki_admin 전체 응답과 차단 회원의 portal_actor 제한을 확인했다. 별도 RPC, 본인 확인·소유권 검사, 원문 대신 ID 감사 기록을 권고했고 반영했다.
- 변경 파일은 admin.ts, admin.css, modules/X/reports.ts, modules/X/reports.sql, modules/X/test.sql, modules/X/check.sh 및 이 인계서다.
- 관리자 신고 처리 탭과 회원용 접수·이의신청 UI, 최초 처리·최종 답변 및 이력 SQL 초안을 추가했다. 관리자 자신이 제출한 건은 직접 처리할 수 없다. 차단된 본인도 인증 후 이의신청할 수 있다.
- MAIN은 SQL 검토 후 마이그레이션으로 적용하고 고객센터의 로그인된 회원 전용 영역에 reports(host, client)를 한 번 호출한다. 관리자 탭은 별도로 연결했다. 미적용 시 해당 탭만 오류 안내한다. 운영 DB 변경 없음. 회귀 시 UI 연결부터 제거하고 RPC 실행 권한을 회수하되 자료 보존 정책 확인 전 테이블 삭제는 피한다.
- GitHub 호출은 기존 admin.ts와 신규 신고 모듈 모두 0개다. 신고 탭을 열기 전 신고 조회 0회, 동일 탭 재클릭 시 재조회 0회, 변경 응답으로 상세 갱신해 추가 읽기 0회로 설계했다. 목록은 20개와 다음 페이지 확인용 1개만 조회한다. 기존 wiki_admin 공통 응답 구조는 그대로다.
- Node 24 모듈 로드와 git diff --check 통과. bash modules/X/check.sh로 일회용 PostgreSQL에서 회원 간 격리, 관리자 대기열 제한, 4단계 이력, 감사 로그 2건을 확인했다. 동일한 1,000자 신고 사례의 상세 JSON 1,471바이트 대비 요약 배열 134바이트로 약 91% 감소했다. 운영 네트워크 측정치는 아니다.
- 테스트 인증 함수는 모의 구현이다. 이 작업 공간에 node_modules와 tsc가 없어 전체 타입 검사·브라우저 및 실제 RLS 통합 검증은 MAIN에 요청한다. 동일 시각 커서 경계, 사용자 탈퇴 시 이력 보존 정책, 담당자 배정과 OS-X-002·003은 후속 작업이다.

## ROUND2

기준 8abaec8 · fork/X · REVIEW. 기존 기록의 로컬 홈 경로만 비식별화했다.

- OS-X-001 · /root/cases 담당. modules/X/reports.ts, reports.sql, test.sql에 신고 담당 선점·해제, 다른 담당자의 처리 경합 거부, 감사 기록, 동일 시각 UUID 보조 커서와 회귀 사례를 추가했다. 담당 미지정 건은 직접 답변할 수 있다.
- OS-X-002 · /root/acl 담당. modules/X/groups.sql은 관리자 그룹 관리와 이동 시 권한 이전, 버전 충돌 거부를 제공한다. 기존 개별 문서 ACL을 통과하고 지정 그룹 중 하나에 속해야 한다. 차단·토론 마감과 재개는 기존 관리자·forum.ts 경로를 유지했다.
- OS-X-003 · /root/damage 담당. modules/X/damage.sql은 최근 200판의 현재 문서에서 300바이트 이상 원문이 75% 이상 축소되거나 URL이 10개 이상 증가하면 후보로 표시한다. 관리자가 이력을 확인하고 승인하면 기존 판을 보존해 새 판을 추가한다. 기준판 변경 시 거부하고 복구 기록을 남긴다.
- Fork X에서 admin.ts, admin.css, modules/X/operations.ts에 그룹·훼손 탭과 감사 동작 표시를 연결했다. 네 번째 하위 생성은 동시 한도로 거절되어 직접 modules/X/moderation-test.mjs를 작성했다.
- Node 24에서 node modules/X/moderation-test.mjs 통과. 차단·토론 SQL과 호출 계약은 정적 검사다. 모의 검사에서 조회 두 번과 복구 더블 클릭의 잠재적 요청 4회가 2회로 제한되고 취소 요청은 0회다. 그룹 최초 조회는 1회다. GitHub 네트워크 호출은 변경 전후 0회다. 임시 TypeScript 설정으로 MAIN 의존성을 참조하여 admin.ts와 modules/X/*.ts의 noEmit 검사 통과 후 임시 설정을 제거했다. git diff --check 통과.
- MAIN은 기존 governance 이후 PostgreSQL 15 이상에서 reports.sql, groups.sql, damage.sql을 검토하고 격리 검증 후 적용한다. 1차 reports.sql과 중복 적용하지 않는다. 이미 적용했다면 assignee 열·복합 인덱스 및 함수 교체용 증분 마이그레이션이 필요하다. 고객센터에서 기존 reports(host, client) 연결을 확인한다. 새 관리자 탭은 직접 연결했다.
- 이번 차수는 DB·브라우저 실행 금지로 변경 SQL의 실제 권한·경합·복구 및 모바일 UI 검증은 남아 있다. 1차 수치는 당시 결과다. 그룹 삭제에 따른 제한 해제, 사용자 탈퇴 후 신고 보존, 오탐·쿨다운과 실제 운영 이력 확인이 필요하다. 운영 DB 변경, Git 변경 명령, 배포 없음.

## ROUND2-4

- 신규 독립 검토자 ID `/root/round2four`. 읽기 전용 검토에서 Fork X의 기존 마이그레이션과 SQL 초안 간 확정적인 스키마 충돌은 발견하지 못했다. DB 실행 검증은 하지 않았다.
- 통합 차단 요인으로 회원용 신고 진입점이 남아 있다. X의 admin.ts는 관리자 모드만 호출한다. MAIN은 통합본의 로그인 회원 고객센터에 modules/X/reports.ts의 reports(host, client)가 이미 연결됐는지 확인하고 누락 시 한 번만 연결한다. 비회원에게는 로그인 안내를 표시하고 회원 화면에 staff=true를 전달하지 않는다. 담당 범위 밖 고객센터 파일은 수정하지 않았다.
