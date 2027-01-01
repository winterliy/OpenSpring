# AB · 알림


## OS-AB-001 REVIEW · OS-AB-002 BLOCKED

- 작업 경로 `~/OpenSpring-forks/AB`, 브랜치 `fork/AB`, 시작 SHA `8abaec8dd96c3f90262235418f82cfcfdbb526cc`.
- 독립 검토·테스트 담당 `/root/abtest` (표시 ID, 별도 UUID 미제공). modules/AB/test.mjs 5건 통과. 하위 재귀 생성 없음.
- modules/AB/notifications.mjs에 계정별 브라우저 저장소, 기본 구독 없음, 주제별 구독·철회, 전체 수신 거부, 읽음 처리, 최근 100건 중복 제거, 동시 조회 병합과 증분 커서 적용. panel.mjs는 텍스트 기반 알림 화면, push.mjs는 등록·기존 구독 재사용·저장 실패 시 신규 구독 철회·해제 어댑터다. feed-test.mjs에 모의 데이터 검증 추가.
- Node 24에서 `node --test modules/AB/*test.mjs` 7건 통과. `node --check modules/AB/panel.mjs` 통과. 알림 20건 단건 저장 대비 일괄 저장 20회·17248B → 1회·1617B. 동시 호출 20건은 1회로 통합, 모의 응답 1900B → 95B. 10건 동시 조회와 이후 증분 갱신은 전체 재조회 대비 11회·6138B → 2회·613B. 실제 운영 전송량 측정은 하지 않았다. 신규 모듈의 GitHub 런타임 호출 및 추가 의존성 없음.
- MAIN 연결 요청. 로그인 후 createInbox(uid)를 하나만 만들고 mountInbox(host, inbox, Map 형태의 주제 목록)를 연결한다. 기존 조회 결과 중 권한 확인된 공개 표시용 이벤트만 inbox.ingest([{id,topic,title,at}])에 공급한다. id는 전역 고유 문자열, at은 밀리초다. 민감한 메시지 본문은 로컬에 저장하지 않는다. 별도 조회가 필요하면 createFeed(inbox, fetchDelta)의 refresh()를 호출한다. fetchDelta(cursor, signal)는 events와 cursor를 반환한다. 로그아웃 시 stop()과 화면 해제 함수를 호출한다.
- 제한. 이 브라우저에만 보관하며 다중 탭 동시 쓰기 충돌, 기기 동기화, 차단·수신 거부 기간의 서버 재전송 방지는 X 및 MAIN 협의 필요. UI 실제 브라우저 통합 전이다. 푸시는 별도 서비스 워커, 사용자 동의, 공개 VAPID 키, 계정·기기별 인증된 save/remove 및 발송 환경이 필요하다. 준비 전 활성화하지 않는다. 전체 수신 거부와 로그아웃 시 서버 구독 해제 연결 필수. 실제 등록·발송·운영 DB 변경 없음. 복구는 MAIN에서 모듈 연결을 해제한다.

## ROUND2

- fork/AB · 8abaec8 · 하위 ID /root/push2 (푸시 예외), /root/worker2 (수신·클릭), /root/panel2 (화면), /root/feedcheck (조회 실패·로그아웃). 이전 인계 기록 유지.
- OS-AB-001 REVIEW. modules/AB/entry.ts의 mount(host,{mode:"notifications",query:"",userId})를 MAIN 라우터에서 호출하고 반환한 정리 함수를 이탈 때 실행한다. notifications.mjs와 panel.mjs는 구독·수신 거부·읽음·필터·포커스·구독 시작 시각을 처리한다. 로그인 ID를 대조하고 portal_identity와 portal_letters의 수신자 및 구독 채널로 제한한다. ID·종류·시각만 최신 100개 조회하며 제목과 본문은 전송하지 않는다. 최초 열기 및 수동 갱신만 사용한다. 현재 마운트 내 증분 커서, 동시 요청 공유, 계정 변경 시 중단을 적용했다. GitHub 호출 없음.
- OS-AB-002 연결 코드 REVIEW, 운영 검증 BLOCKED. push.mjs는 중복 변경 차단과 실패 복구를 지원한다. worker.js를 MAIN의 앱 기본 경로 서비스 워커에 포함하고 중복 리스너를 피한다. 가입자 본문 없이 공통 문구만 표시하고 클릭 시 #notifications로 연결한다. entry.ts의 configurePush({registration,applicationServerKey,save,remove})에 활성 등록과 VAPID 공개키 바이트 및 인증된 서버 콜백을 전달한다. save(uid,subscriptionJSON,channels), remove(uid,endpoint?)는 실패 시 예외를 던져야 한다. 미설정 시 알림함만 표시한다. 주제 제거 시 푸시 전체 해제를 시도하므로 남은 주제는 다시 등록한다. MAIN은 로그아웃 전 기기 구독을 철회하고 서버에서 계정·동의·권한을 재검증해야 한다.
- node --test modules/AB/*test.mjs 총 16건 통과. 기존 test.mjs·feed-test.mjs와 신규 push-test.mjs·worker-test.mjs·extra-test.mjs 포함. 모의 20회 동시 조회 1900→95B, 증분 포함 11회 6138B→2회 613B, 일괄 저장 20회 17868B→1회 1648B. 임시 경로 매핑으로 entry.ts TypeScript noEmit 검사 및 git diff --check 통과.
- 한계. 실제 브라우저·운영 DB·외부 발송 검증은 수행하지 않았다. 서버 발송자와 인증된 구독 저장 API는 MAIN 구성 필요. 상태는 브라우저별이며 기기 간 동기화, 시계 오차, 동시 탭 쓰기 충돌과 100건 초과 누락 가능성이 있다. MAIN에서 실제 로그인 전환, 푸시 철회 실패, 서비스 워커 경로 및 접근성 검증 필요. DB 적용이나 Git 변경 명령 없음.
