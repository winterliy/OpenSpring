# AC · 계정 보호


## OS-AC-001 · OS-AC-002 · OS-AC-003 부분 인계 · REVIEW

- 작업 경로 `~/OpenSpring-forks/AC`, 브랜치 `fork/AC`, 기준 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`.
- 독립 하위 에이전트 ID `/root/review_ac`가 기존 인증·권한 경로를 검토하고 실제 account.ts를 오프라인 모의 환경에서 실행했다. 방 조회만 1회 실패하는 경우 최초 5건과 재시도 5건을 확인했다. 하위는 `modules/AC/baseline-test.mjs`만 작성했다.
- `account.ts`에서 관리자 상세 현황 자동 호출을 제거했다. 관리자 전용 링크는 회원에게 표시하되 권한 검사는 기존 관리 화면 및 서버에서 그대로 수행한다. 공간 목록은 운영·가입한 방의 표시 필드 5개만 요청한다. 가입 공간 40개씩 묶고 목록 조회에 성공한 입력은 같은 화면에서만 재사용한다. 보관함·가입 목록은 1,000개씩 추가 조회한다. AC 소유 파일에서 GitHub API 런타임 호출은 발견되지 않았다.
- `modules/AC/protection.ts`, `login.css`에 최근 로그인 시각, 확인 후 다른 세션 갱신 중단, 개인정보센터 링크와 기본 정보 4개 필드 JSON 다운로드를 추가했다. 세션 종료는 현재 탭을 유지하며 발급된 토큰이 즉시 무효화된다고 안내하지 않는다.
- `scripts/member-test.mjs`에 모의 회원의 다른 세션 종료 후 계정 유지 확인을 추가했다. `modules/AC/protection-test.mjs`는 필드 허용 목록과 취소·실패·재시도·중복 클릭을 검사한다.
- Node 24 오프라인에서 `node modules/AC/baseline-test.mjs` 최초 4건 + 재시도 1건으로 누적 10→5건, 1,001개 보관함 항목의 2페이지 합계 확인. `node modules/AC/protection-test.mjs`, `node --check account.ts`, `node --check scripts/member-test.mjs`, `git diff --check` 통과. 실제 전송 바이트와 지연은 측정하지 않았다.
- MAIN은 통합 시 의존성이 설치된 환경에서 타입 검사, 서식, Chrome 회귀 검사와 PostgREST 필터·RLS 동작을 확인한다. 이 작업 공간에는 node_modules 및 tsc가 없어 브라우저·타입 검사는 수행하지 않았다. 테스트 스크립트는 저장소 루트에서 실행한다.
- 계정별 최근 로그인 한 건만 지원한다. 서버 측 기기별 이력·개별 기기 해제, MFA 강제, 회원 탈퇴 및 전체 자료 내보내기와 약관 검토는 남아 있다. DB 변경·외부 발송·스테이징·커밋·푸시·배포 없음.

## ROUND2

기준 `8abaec8dd96c3f90262235418f82cfcfdbb526cc` · `~/OpenSpring-forks/AC` · `fork/AC` · REVIEW

- 실제 하위 ID는 `/root/mfa`, `/root/devices`, `/root/exportdata`다. 네 번째 생성은 동시 실행 한도로 실패하여 AC가 통합과 독립 테스트를 맡았다. 1차 변경은 보존했다.
- OS-AC-001 · `scripts/member-test.mjs`의 기존 이메일 선인증·복구 흐름에 관리자 회원가입 버튼 부재와 비밀번호 자동완성 검사를 추가했다. 브라우저 실행은 MAIN 전용이다.
- OS-AC-002 · `login.ts`, `modules/AC/challenge.ts`에서 등록된 인증 앱이 있으면 로그인 뒤 번호를 확인하고 취소 시 현재 세션을 종료한다. `modules/AC/mfa.ts`에 등록·확인·등록 취소·해제, `modules/AC/devices.ts`와 `devices.sql`에 요청 시 본인 세션 최대 20건 조회와 미설정 시 최근 로그인 대체 표시를 구현했다. 삭제된 과거 세션 전체 이력과 개별 원격 세션 종료는 지원하지 않는다. 다른 세션을 일괄 종료할 수 있다.
- 중요 · 현재 일반 로그인 클라이언트가 비밀번호 성공 시 먼저 AAL1 세션을 발급한다. UI 챌린지만으로 접근을 강제할 수 없다. MAIN은 배포 전 등록 사용자에 대한 서버 AAL2 검사를 관리자·회원 RPC, 데이터·스토리지 정책에 적용하고 인증 중 화면 재렌더·취소·복구를 검증해야 한다.
- OS-AC-003 · `modules/AC/protection.ts`, `login.css`에서 처음 펼칠 때 모듈을 읽는다. `modules/AC/export.ts`에서 8개 테이블의 본인 자료를 명시적 요청 시만 내보낸다. 수신 메시지·공동 초안·로컬 파일은 제외한다. `modules/AC/privacy.ts`, `closure.sql`에서 이용 조건·기록 보존 안내와 탈퇴 신청·상태·취소를 제공한다. 실제 삭제는 운영자 검토가 필요하며 자동 처리하지 않는다. 정식 약관 확정·검토 절차는 MAIN 담당이다.
- MAIN은 두 SQL 초안의 권한·스키마를 검토한 후 적용하고 탈퇴 큐를 운영 절차에 연결한다. 미적용 시 상태 확인 실패를 알리며 접수로 오인하지 않는다. DB 적용, 외부 발송, 브라우저 실행 및 Git 변경 명령은 수행하지 않았다.
- `node modules/AC/login-test.mjs` 인증 앱 재시도·성공·취소 및 탈퇴 요청·취소, `protection-test.mjs` 기본 정보·세션 범위, `baseline-test.mjs` 누적 10→5건과 1,001개 행 합계 통과. 모듈 로딩은 사용자 동작까지 지연하고 초기 데이터 호출을 늘리지 않았다. AC에 GitHub 자동 호출 없음. 로컬 의존성을 매핑한 임시 설정으로 account.ts·login.ts·AC 모듈 TypeScript 검사, 회원 테스트 구문 검사와 git diff --check 통과. MAIN에서 운영 전 별도 모의 브라우저 통합 검사 필요.
