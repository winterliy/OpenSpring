# AJ · 서비스 연결


## OS-AJ-001 · OS-AJ-002 · OS-AJ-003 — REVIEW

- 작업 경로 `../OpenSpring-forks/AJ`, 브랜치 `fork/AJ`, 기준 `8abaec8`. 하위 ID `/root/aj_review` 한 명이 독립 검토와 `modules/AJ/review.test.mjs` 4건을 완료했다. MAIN은 공개 반영 시 로컬 경로를 상대 경로로 치환할 수 있다.
- 수정한 `catalog.ts`에서 Workspace의 HTML 경로 탐색과 60초 타이머를 없앴다. 기존 hub.ts 호출용 Promise를 유지했다. 빌드 변수 `VITE_INAZINA_WORKSPACE_PATH`는 확인한 공개 하위 경로 `workspace` 또는 `work`만 허용한다. 그 외에는 공식 홈이다. 사용자 입력이나 계정 정보는 외부 URL에 넣지 않는다.
- 수정한 `directory.ts`에서 화면별 서비스명·별칭을 정규화하고 두 정렬을 미리 계산한다. 같은 검색어의 중복 렌더링을 생략한다. Workspace와 NARU 광장은 사용자가 선택한 경우에만 새 탭에서 열고 참조 정보를 제외한다. 외부 사이트 장애 시 원래 목록에 남은 내부 안내 링크 `#inazina`를 사용할 수 있다.
- 신규 `modules/AJ/directory.test.mjs`에서 허용 경로, 무조회, 중복 입력, 화면 간 상태 분리, 별칭·대체 경로를 검사했다. 하위 검토는 서비스 키 고유성·분류와 Supabase 개인 항목 소유자 및 메시지 참여자 정책의 마이그레이션 계약을 검사했다.
- Node 24에서 `node --test modules/AJ/*.test.mjs` 6/6 및 `git diff --check` 통과. 변경 전후 각각 새 Node 프로세스에서 Workspace 제목이 없는 32,790바이트 모의 HTML을 반환하고 workspaceURL() 50회 동시 호출 시 GET 2회·65,580바이트에서 0회·0바이트로 감소했다. 압축·헤더 제외 모의 응답 기준이며 사용자 클릭 이후 외부 페이지는 제외한다.
- 루트 TS 점검에서 GitHub API·raw 원문 자동 조회를 찾지 못했다. cloud.ts의 공개 문서·판본은 wiki_current·wiki_revisions, projects.ts의 저장소 정보는 로컬 repositories.json이다. Pages 호스팅과 사용자가 누르는 외부 링크는 유지한다.
- MAIN 후속 사항은 확인된 Workspace 경로가 있는 경우에만 Pages 빌드 변수 전달, hub.ts 개별 광장 화면에도 내부 대체 안내 연결, 브라우저 통합 테스트다. 자동 장애 감지는 하지 않는다. my.ts의 즐겨찾기·구독과 publish.ts 재생 위치는 기기 단위 저장이므로 계정별 분리 여부를 O·S와 협의한다. 운영 DB·실계정·외부 경로는 조회하지 않았으며 의존성 미설치로 전체 빌드 및 브라우저 검사는 수행하지 않았다. SQL 변경 없음.
