# Q · 내부 통신


## OS-Q-001 · OS-Q-002 · OS-Q-003 — REVIEW

- 경로 `OpenSpring-forks/Q` · 브랜치 `fork/Q` · 시작 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`
- 독립 검토자 `/root/q_review`가 기존 5초 주기 전체 조회, 참여자 SELECT 및 발신자 DELETE 정책, UPDATE 부재와 EML 테스트의 단일 파일 입력 제약을 확인했다. 초기 GET 포함 60초간 13회라는 기준을 독립적으로 확인했다.
- 변경 파일은 `inbox.ts`, `modules/Q/model.ts`, `modules/Q/contacts.ts`, `modules/Q/inbox-test.mjs`, `modules/Q/groups.draft.sql`, `modules/Q/groups-test.sql`, `modules/Q/groups-test.sh`, 이 인계서다.

### 기능과 한계

- 내부 메일은 12 KiB 이하 UTF-8 TXT·MD·CSV 한 개를 메시지에 함께 저장한다. 수신 시 일반 텍스트로만 미리 보고 .txt로 내려받는다. 기존 EML 입력은 유지한다. 이전 클라이언트에서는 직렬화된 첨부가 본문으로 보인다. 바이너리와 대용량 첨부는 AA의 비공개 저장소 정책이 필요하다.
- 읽음·보관은 사용자 ID와 채널별로 이 브라우저에 최근 설정 500건의 ID와 플래그만 저장한다. 받은함 최근 100건 기준이다. 서버 동기화 및 읽음 확인 발송 기능은 없다.
- 채팅은 열려 있는 상대를 서버에서 필터링하고 최근 100건의 ID로 회수를 감지한다. 변경 시 전체 목록을 갱신하며 변화가 없으면 조회 간격을 5초에서 최대 20초로 늘린다. 숨김 탭·진행 중 중복 폴링과 중복 전송을 막는다. Q 내부에 GitHub 런타임 호출은 기존과 변경 후 모두 없다.
- 주소록 버튼으로 기존 personal_items의 회원 필명을 조회하고 탭으로 구분한 필명·그룹을 최대 100명씩 가져온다. 기존 목록 및 입력 내 중복 필명을 제외한다. 동시 가져오기 경쟁은 DB 고유 제약이 없어 남는다. O 담당 my.ts에는 변경이 없다.
- 그룹 접근 제어는 MAIN 검토용 SQL 초안만 작성했다. 기존 1:1 쪽지 회수는 유지한다. 실제 그룹 생성·초대·탈퇴 UI, 재가입 정책과 운영 DB 연결은 아직 없다. MAIN은 별도 검토 후 마이그레이션을 결정하고 재가입 시 joined_at을 새로 설정해야 한다. 도입 전에는 DB 복구 조치가 필요 없다.

### 검증

- Node 24와 오프라인 npm 캐시로 Q 전용 임시 복사본에서 TypeScript 검사 통과. 임시 의존성은 검사 후 정리했다.
- 의존성 설치된 루트에서 `node modules/Q/inbox-test.mjs`로 재현 가능하다. Chrome 모의 서버에서 100건·60초·변경 없음 기준 목록 GET 13회 → 5회, UTF-8 JSON 742,313 → 72,505바이트. HTTP 헤더·압축·인증 RPC 제외. 회수 후 99건, 텍스트 첨부 안전 표시, 크기 제한, 읽음과 보관, 중복 제외 검사를 통과했다. 실제 운영 트래픽 수치가 아니다.
- `sh modules/Q/groups-test.sh` 통과. 임시 PostgreSQL의 모의 계정으로 참여자 읽기·쓰기, 직접 테이블 접근 차단, 탈퇴 후 읽기·전송 거부, 비참여자 읽기 거부를 확인하고 롤백·종료했다. 운영 DB·실제 발송·Git 변경 명령은 사용하지 않았다.
- 통합 앱의 실제 권한·가입자 시나리오와 전체 CI는 MAIN 검증이 필요하다.

## ROUND2

REVIEW · OpenSpring-forks/Q · fork/Q · 기준 8abaec8 · 이전 인계본의 미커밋 변경을 이어서 작업함.

- 하위 에이전트 /root/qsql은 그룹 SQL 및 검사 시나리오, /root/qui는 그룹 대화 화면, /root/qcontacts는 주소록 통합과 경합 처리를 구현했다. 네 번째 /root/qtests는 동시 실행 한도에 걸려 Q가 직접 테스트를 작성했다.
- OS-Q-001 · inbox.ts와 modules/Q/mailbox.draft.sql에 수신자 전용 읽음·보관 RPC를 연결했다. 계정 및 수신자 확인, 원본 회수 시 상태 삭제, 폴더마다 최신 100건을 한 번에 조회한다. RPC 미설정 시 기존 기기별 표시로 돌아간다. 기존 기기 상태 자동 이관은 없으며 첨부는 이전 12 KiB 텍스트 한도를 유지한다.
- OS-Q-002 · inbox.ts에서 modules/Q/groups.ts로 연결한다. groups.draft.sql과 groups-test.sql을 갱신했다. 그룹 생성·초대·수락·거절·수동 새로고침·읽기·쓰기·탈퇴를 제공한다. 서버는 참여 시점과 탈퇴 여부를 검사하고 미설정 시 화면에서 이용 제한을 안내한다. 기존 개인 쪽지는 그룹 탈퇴와 별개로 송수신 당사자만 열람한다.
- OS-Q-003 · modules/Q/contacts.ts 및 contacts.draft.sql에서 가져오기 시 계정별 잠금과 중복 재검사를 수행한다. 미설정 시 Web Locks와 제목 재조회로 보완하지만 다른 기기와 기존 my.ts의 직접 저장까지 중복 방지를 보장하지 않는다.
- 검증 · MAIN 의존성을 경로 매핑한 TypeScript 검사 통과. node --test modules/Q/unit-test.mjs 5건 통과. qcontacts는 모의 가져오기·권한 오류·대체 경로를 확인했다. GitHub 자동 호출 추가 없음. SQL 검사는 정적 단언이며 이번 라운드는 브라우저·DB를 실행하지 않았다.
- MAIN 요청 · 세 *.draft.sql을 각자 신규 마이그레이션 후보로 검토한다. 1차 미적용을 전제로 하므로 1차 그룹 SQL과 함께 적용하지 않는다. 격리 DB에서 그룹 테스트와 발신자·타인 플래그 변경 거부, 회수 후 삭제, 동시 주소록 가져오기를 검증한다. 기존 회원 테스트 모의 라우터에 q_mailbox 미설정 응답(PGRST202)을 추가한다. modules/Q/inbox-test.mjs는 MAIN 전용 Playwright Chromium headless로 변경했다. 검증 후 MAIN만 통합한다.

## ROUND2-4

- 독립 검토 ID `/root/q_round2_4` · 읽기 전용 검토 완료. 공통 scripts/member-test.mjs의 미등록 RPC 요청 중단으로 q_mailbox의 미설정 대체 경로가 검증되지 않는다. MAIN에서 portal_identity 분기 옆에 q_mailbox 응답을 HTTP 404 및 JSON {"code":"PGRST202"}로 지정해 주세요.
- modules/Q/inbox-test.mjs에서 모든 RPC에 필명을 반환하던 모의를 수정해 미설정 응답을 구분했다. 실제 권한 오류를 우회하지 않는다.
- inbox.ts에서 동일 목록 새로고침 후 기존 버튼의 배열 참조와 캐시가 달라져 상태 변경 표시가 누락되는 문제를 수정했다. 읽음·보관 변경 시 이전 렌더링 서명도 무효화한다.
- node --test modules/Q/unit-test.mjs 5건 및 git diff --check 통과. 브라우저·외부 통신·DB 실행과 Git 변경 명령은 없었다. 실제 화면 회귀 검증은 MAIN 담당이다.
