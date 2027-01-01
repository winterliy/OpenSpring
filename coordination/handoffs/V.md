# V · 장소·교통


## OS-V-001 · REVIEW / OS-V-002 · 부분 검증 / OS-V-003 · BLOCKED

- 작업 공간 `~/OpenSpring-forks/V` · `fork/V` · 기준 `8abaec8`.
- 하위 에이전트 `/root/review_v`가 독립 소스 검토를 완료했다. planner.ts는 개인 일정 저장만 수행한다. hub.ts 여행·호텔·티켓에 직접 예매나 결제 경로가 발견되지 않았다. 찜 전체 흐름과 운영 DB 검증은 남아 있다. 항공은 공항 홈페이지 링크, 선박·기차·버스는 지도 검색으로 실제 운행 정보는 제공하지 않는다.
- 변경 파일은 places.ts, modules/V/lookup.ts, modules/V/lookup-test.mjs 및 본 인계서다. 음식점 필터, 출발지 설정 및 현재 선택한 장소까지 OpenStreetMap 길찾기 링크를 추가했다. 링크 클릭 시에만 두 좌표를 경로 서비스에 전달한다. 자체 경로 계산은 없다. 지도 모듈의 직접 GitHub 런타임 의존은 기존에도 없었다.
- 동일 조회의 진행 중 요청을 합치고 결과를 지도 인스턴스별 5분간 최대 32개 보관한다. 실패 결과는 저장하지 않으며 늦게 도착한 결과는 새 선택을 덮어쓰지 않는다.
- Node 24.21.0에서 `node modules/V/lookup-test.mjs` 통과. 1.2초 간격 5회 반복의 기존 매번 조회 방식 대비 5→1회, 모의 응답 본문 합계 415→83바이트. 동시 요청 공유, 필터 분리, 만료, 실패 후 재시도, 경로 URL도 검증했다. 실제 네트워크 전송량은 측정하지 않았다.
- 외부 요청·운영 DB 변경 없음. 의존성 미설치로 MAIN에서 타입 검사와 브라우저 통합, Photon 필터 및 실제 길찾기 확인 필요. 공통 화면 변경은 없으며 롤백 시 위 세 코드 파일 변경만 되돌린다.

## ROUND2

fork/V · 기준 8abaec8 · REVIEW. 새 하위 담당은 /root/transit, /root/wishlist, /root/lookups다. 네 번째 /root/checkout 생성은 동시 실행 한도로 거절되어 V가 통합 및 예매 차단 검사를 직접 수행했다.

- OS-V-001 · places.ts, modules/V/lookup.ts, modules/V/pins.ts. 음식점 필터 연결, 잘못된 좌표·응답 거부, 오류 후 재시도, 계정별 핀 표시. 비회원 핀은 화면 메모리만 사용한다. 소유자 없는 기존 핀은 보존하되 자동 노출하지 않는다. 기존 개인정보센터의 전체 핀 삭제는 기기 전체에 적용된다.
- OS-V-002 · modules/V/wishes.ts. 여행·숙박·티켓 후보를 계정별 탭 저장소에 보관하고 여행 수첩에서 비용·날짜별 비교한다. 비회원은 저장 목록을 읽지 않는다. 결제·예매 동작 없음. 서버 동기화 및 운영 DB 검증은 하지 않았다.
- OS-V-003 · modules/V/transit.ts. 항공·선박·기차·버스에 사용자 요청 시 HTTPS GET 조회, 60초 캐시, 취소·시간 제한 적용. 연결 전에는 출발·도착 지도 링크만 생성한다. 실제 운행 검증은 제공처 설정 대기다.
- MAIN 연결 · modules/V/entry.ts의 mount(host,{mode,query,userId})를 전용 빈 영역에 호출하고 경로·계정 변경 시 반환 정리 함수를 실행 후 재마운트한다. places는 기존 hub.ts가 렌더링하므로 추가 지도 생성 없음. 공개 빌드 변수 VITE_TRANSIT_URL에 인증 정보 없는 HTTPS 주소를 지정하면 mode/from/to/date 쿼리와 services 배열(name, departure, arrival, 선택 status) JSON이 필요하다. 기본 비설정 상태 유지. SQL 변경 없음.
- 검사 · node modules/V/lookup-test.mjs 및 node modules/V/checkout-test.mjs, 로컬 tsc 임시 경로 매핑 검사와 git diff --check 통과. 반복 장소 조회 모의 응답 5회 415바이트에서 1회 83바이트로 감소. 예매 차단 검사는 소스 회귀 검사이며 실제 결제·외부 API·브라우저는 실행하지 않았다. GitHub 자동 호출 없음. MAIN 전용 headless 통합 확인 필요.

## ROUND2-4

- 신규 독립 검토자 `/root/round2_4`가 기존 지도 영역을 전달하면 `modules/V/entry.ts`의 초기화가 지도까지 지울 수 있음을 확인했다. places 분기를 replaceChildren 호출보다 앞으로 옮겼다. 음식점 필터 전달은 정상이다.
- Node 내장 타입 제거 후 외부 모듈을 제외한 mount에 삭제 시 실패하는 모의 host를 전달해 지도 보존 검사를 통과했다. MAIN의 전용 영역 라우팅 연결은 여전히 필요하다. 브라우저·외부 통신·DB·배포·Git 변경은 수행하지 않았다.
