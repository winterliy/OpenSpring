# AI · 공개 콘텐츠


## OS-AI-001 · OS-AI-002 · OS-AI-003 · REVIEW

- 경로 `~/OpenSpring-forks/AI`, 브랜치 `fork/AI`, 시작 기준 `8abaec8`. MAIN 통합 대기. 운영 DB와 외부 저장소는 건드리지 않았다.
- 독립 검토 `/root/ai_review`가 Node로 19개 저장소의 슬러그·제목 유일성과 언어·날짜를 확인했다. 기존 GitHub 자동 요청은 0개이며 외부 출처 링크만 있었다. 공개 저장소가 법인 소유를 입증하지 않음을 확인했다.
- 수정 파일은 `about.ts`, `projects.ts`다. 신규 파일은 `modules/AI/team.ts`, `modules/AI/guide.ts`, `modules/AI/pages.ts`, `modules/AI/directory.ts`, `modules/AI/check.mjs`, 이 인계 기록이다.
- 프로젝트 배너에서 팀·기여 안내와 인물 문서로 이어진다. 프로젝트 목록은 로컬 저장소 데이터와 현재 문서 목록을 한 번만 대조하며, 누락된 문서는 제목 검색으로 안내한다. 구독 목록도 색인으로 조회하고 읽은 날짜가 같은 문서는 다시 저장하지 않는다. INAZINA 명령어의 검색 문자열은 화면당 한 번 생성한다.
- 팀 소개와 INAZINA 안내를 별도 로컬 청크로 분리했다. 화면을 떠난 뒤 도착한 응답은 무시한다. GitHub API·원격 이미지 자동 요청 없이 동작하며 기존 외부 출처 링크는 선택 시에만 열린다. 시뮬레이터·법인·인물 문서를 구분하고 지분·소유 관계의 미확인 상태를 명시했다.
- Node 24.21.0에서 `node modules/AI/check.mjs` 통과. 모의 문서 19건을 10회 필터링할 때 이전 제목 비교 1,900회에서 최초 제목 읽기 19회, 추가 읽기 0회로 줄었다. Kotlin 7건, 누락·설명 검색, 라우트 이탈 및 같은 화면의 재진입 경합을 확인했다. `git diff --check` 통과.
- 첫 화면의 담당 TS·CSS 소스를 연결 후 Python gzip으로 비교했다. 기존 about.ts, about.css, projects.ts, projects.css 합계 20,938바이트에서 about.ts, projects.ts, projects.css, pages.ts, directory.ts 합계 10,536바이트로 바뀌었다. gzip 기준 7,751→4,079바이트다. 이는 소스 비교이며 실제 빌드 전송량은 MAIN에서 확인해야 한다. 해당 페이지 방문 시 별도 청크를 로드한다.
- OS-AI-003 후속 점검 목록. 소개 히어로는 인라인 SVG, INAZINA 가이드는 CSS 배경이므로 원격 이미지 교체 대상이 없다. 외부 INAZINA 사이트 자체의 대표 이미지·모바일 크롭은 별도 검토가 필요하다. 공식 사이트의 #invite, #support, help/, operations/, terms/, privacy/, notices/와 Workspace·NARU 공개 경로는 운영 응답과 이동 대상을 확인한 뒤 변경한다.
- 이 작업 공간에는 node_modules가 없다. 외부 요청·운영 DB 조회를 하지 않아 현재 공개 저장소와 실제 문서의 최신 일치 여부, 외부 링크 응답은 미검증이다. MAIN에서 타입 검사·Vite 빌드와 test.mjs의 배너, 19개 문서, 39개 명령어 브라우저 검사를 실행하고 Pages 하위 경로에서 분리 청크를 확인한다.

## ROUND2

fork/AI · 8abaec8 · REVIEW. 1차 인계본을 유지하고 다음 변경을 추가했다.

- OS-AI-001 · `/root/coverage`가 projects.ts와 projects.css에 연결·누락 필터와 접근 가능한 결과 집계를 추가했다. 모의 목록 19개 중 연결 1개와 누락 18개를 확인했다.
- OS-AI-002 · `/root/sources`가 modules/AI/team.ts에 인물·프로필 저장소·시뮬레이터·법인의 별도 링크와 공개 자료로 확인할 수 없는 지분·직책의 범위를 표시했다.
- OS-AI-003 · modules/AI/audit.py와 audit_test.py를 추가했다. 1차 변경 필요 목록을 기준으로 정적 사이트 내보내기의 이미지·대체 텍스트·로컬 링크와 공식 안내 경로를 오프라인에서 점검한다. MAIN은 승인된 정적 사본이 있을 때 python3 -B modules/AI/audit.py <내보내기폴더>로 확인한다. 실제 INAZINA 사본은 제공되지 않아 실사이트 이미지 및 링크 상태는 미확인이다. JS 렌더링과 CSS 배경은 정적 검사 범위 밖이다.
- `/root/failures`가 modules/AI/pages.ts에 오프라인 안내와 재시도·새로고침을 추가했다. 네 번째 생성은 동시 실행 제한으로 실패해 AI가 직접 modules/AI/check.mjs에 누락·중복·경합·실패 복구 검사를 추가했다. modules/AI/directory.ts와 guide.ts는 서식 정리했다.
- node modules/AI/check.mjs, python3 -B modules/AI/audit_test.py, 기준 의존성과 qrcode 타입 경로를 사용한 about.ts·projects.ts의 tsc noEmit 검증 통과. 제목 비교 1,900회에서 최초 읽기 19회, 이후 0회. 최초 담당 소스 gzip 추정 7,751→4,565바이트. 실제 전송량은 미측정이다. 자동 GitHub 호출은 없다.
- MAIN은 기존 라우트 그대로 통합하고 전용 헤드리스 환경에서 1차 화면 검사와 누락 필터를 검증한다. 브라우저·외부 요청·Git 변경 명령·DB 작업은 실행하지 않았다.

## ROUND2-4

네 번째 독립 리뷰 담당 `/root/integration_review`가 지연 로딩 중 화면 이동·재진입 시 이전 응답이 새 화면을 덮을 가능성을 읽기 전용으로 확인했다. `node modules/AI/check.mjs`의 경합·재시도·이전 새로고침 버튼 무효화 검사가 통과했다. 해당 범위에서 통합 차단 요인이 없어 코드 수정은 없었다. AI도 Node 검사와 `python3 -B modules/AI/audit_test.py`를 다시 실행해 통과했다.
