# AJ · 서비스 연결


## OS-AJ-001 · OS-AJ-002 · OS-AJ-003 — REVIEW

- 작업 경로 `~/OpenSpring-forks/AJ`, 브랜치 `fork/AJ`, 기준 `8abaec8`. 하위 ID `/root/aj_review` 한 명이 독립 검토와 `modules/AJ/review.test.mjs` 4건을 완료했다. MAIN은 공개 반영 시 로컬 경로를 상대 경로로 치환할 수 있다.
- 수정한 `catalog.ts`에서 Workspace의 HTML 경로 탐색과 60초 타이머를 없앴다. 기존 hub.ts 호출용 Promise를 유지했다. 빌드 변수 `VITE_INAZINA_WORKSPACE_PATH`는 확인한 공개 하위 경로 `workspace` 또는 `work`만 허용한다. 그 외에는 공식 홈이다. 사용자 입력이나 계정 정보는 외부 URL에 넣지 않는다.
- 수정한 `directory.ts`에서 화면별 서비스명·별칭을 정규화하고 두 정렬을 미리 계산한다. 같은 검색어의 중복 렌더링을 생략한다. Workspace와 NARU 광장은 사용자가 선택한 경우에만 새 탭에서 열고 참조 정보를 제외한다. 외부 사이트 장애 시 원래 목록에 남은 내부 안내 링크 `#inazina`를 사용할 수 있다.
- 신규 `modules/AJ/directory.test.mjs`에서 허용 경로, 무조회, 중복 입력, 화면 간 상태 분리, 별칭·대체 경로를 검사했다. 하위 검토는 서비스 키 고유성·분류와 Supabase 개인 항목 소유자 및 메시지 참여자 정책의 마이그레이션 계약을 검사했다.
- Node 24에서 `node --test modules/AJ/*.test.mjs` 6/6 및 `git diff --check` 통과. 변경 전후 각각 새 Node 프로세스에서 Workspace 제목이 없는 32,790바이트 모의 HTML을 반환하고 workspaceURL() 50회 동시 호출 시 GET 2회·65,580바이트에서 0회·0바이트로 감소했다. 압축·헤더 제외 모의 응답 기준이며 사용자 클릭 이후 외부 페이지는 제외한다.
- 루트 TS 점검에서 GitHub API·raw 원문 자동 조회를 찾지 못했다. cloud.ts의 공개 문서·판본은 wiki_current·wiki_revisions, projects.ts의 저장소 정보는 로컬 repositories.json이다. Pages 호스팅과 사용자가 누르는 외부 링크는 유지한다.
- MAIN 후속 사항은 확인된 Workspace 경로가 있는 경우에만 Pages 빌드 변수 전달, hub.ts 개별 광장 화면에도 내부 대체 안내 연결, 브라우저 통합 테스트다. 자동 장애 감지는 하지 않는다. my.ts의 즐겨찾기·구독과 publish.ts 재생 위치는 기기 단위 저장이므로 계정별 분리 여부를 O·S와 협의한다. 운영 DB·실계정·외부 경로는 조회하지 않았으며 의존성 미설치로 전체 빌드 및 브라우저 검사는 수행하지 않았다. SQL 변경 없음.

## ROUND2

- fork/AJ · 기준 8abaec8 · REVIEW. 신규 하위 ID `/root/routes`, `/root/audit`, `/root/fallback`이 각각 분류 모델, 이관 검사, 광장 대체 검사를 구현했다. 네 번째 생성은 동시 실행 한도로 거절되어 AJ가 분류·화면 경계 검사를 맡았다.
- OS-AJ-001 · `modules/AJ/routes.ts`의 서비스 분류를 `directory.ts`의 data-service-kind에 연결했다. 검색·정렬마다 링크를 다시 만들던 방식에서 화면별 경로당 하나를 재사용한다. `modules/AJ/directory.test.mjs`에서 같은 화면의 노드 재사용과 다음 화면의 분리, 특수 키와 분류를 검증했다. `modules/AJ/review.test.mjs`의 기존 SQL 계약 검사도 유지했다. 분류는 탐색 메타데이터로 접근 권한 결정에는 사용하지 않는다.
- OS-AJ-002 · `catalog.ts`의 광장 설정 VITE_INAZINA_PLAZA_PATH는 미설정 또는 naru에서 공개 게시판으로 연결한다. disabled 등 다른 값에서는 공식 홈으로 대체한다. Workspace는 기존 설정을 유지한다. `modules/AJ/fallback.test.mjs`에서 비정상 설정 11종과 무조회 동작을 검증했다. 기존 모의 GET 2회·65,580바이트 대비 현재 자동 요청 0회. 실시간 장애 탐지 대신 새 탭과 내부 안내를 유지한다.
- OS-AJ-003 · `modules/AJ/runtime.test.mjs`에서 루트와 AJ TypeScript의 명시적 GitHub API·raw URL 및 구형 번들 경로 부재와 Supabase 3개 테이블 조회를 확인했다. 동적 조합 URL과 다른 모듈은 검사 범위 밖이다.
- `node --test modules/AJ/*.test.mjs` 11/11, `git diff --check` 통과. 브라우저·실계정·운영 DB·외부 경로 미검증. SQL 변경 없음.
- MAIN은 위 파일들을 함께 통합하고 hub.ts에서 광장 링크가 destinations.works와 같으면 공식 홈으로 라벨을 바꾼다. 필요 시 빌드 변수 2종을 전달한다. 기본값은 별도 설정이 필요 없다. 화면·실계정 권한 검증은 MAIN에 인계한다.

## ROUND2-4

- 네 번째 독립 검토자 `/root/aj_fourth`가 읽기 전용으로 `directory.ts`의 서비스 분류 모듈 연결을 점검했다. MAIN은 신규 `modules/AJ/routes.ts`를 반드시 함께 통합해야 한다.
- 오프라인 테스트 11건 통과. AJ 담당 파일에서 TypeScript 진단은 발견되지 않았으며 추가 코드 수정은 없다. 전체 타입 검사는 작업 공간에서 외부 패키지를 해석하지 못해 실패했다. MAIN의 의존성 환경에서 재검증이 필요하다.
