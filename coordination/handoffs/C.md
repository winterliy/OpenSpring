# C · Spring Writer


## OS-C-001 · OS-C-002 · OS-C-003 — REVIEW

- 경로 `~/OpenSpring-forks/C` · 브랜치 `fork/C` · Phase 0 기준 `8abaec8`. 독립 검토 에이전트 `/root/review_c`가 `modules/C/review.mjs`를 작성하고 7개 검사 통과를 보고했다. 지적된 중첩 링크 바깥 괄호 누락도 수정하고 별도 검증했다.
- 변경 파일은 `authoring.ts`, `studio-tools.ts`, `studio.css`, 신규 `modules/C/edit.ts`, `modules/C/panels.ts`, `modules/C/visual.ts`, `modules/C/review.mjs`, `modules/C/browser.mjs`와 이 인계서다.
- 빈 줄 기준 블록 이동·단계별 실행 취소, 닫히지 않은 코드 블록의 이동 차단, 선택 밖 블록으로 전환하는 시각 편집과 적용 전 미리보기를 구현했다. 원본 헤더와 변경하지 않은 본문 구간은 그대로 사용한다. 표·코드·위키 전용 표기는 원문 편집으로 제공한다.
- 문법 자동완성 버튼과 Ctrl+Space로 로컬 예시 8종을 검색하고 삽입한다. 게시 전 검사에서 닫히지 않은 코드와 링크 위치를 선택하고 닫기 기호를 추가할 수 있다.
- 담당 런타임 파일에서 GitHub 직접 호출이나 fetch는 발견되지 않았다. 자동완성은 외부 요청이 없다. 검사 시 문단 재파싱을 줄였고 원문이 같으면 저장과 렌더링을 생략한다. 초안 목록·비교·저장의 연속 클릭을 방어한다. 목록과 기준 버전이 같고 변경이 있으면 서버의 expected 버전 검사와 변경분 저장을 먼저 사용한다. 충돌하면 최신 본문을 다시 받아 병합한다.
- Node 24.21.0에서 `node --test modules/C/review.mjs` 7/7, 소스 전체 TypeScript noEmit 검사(공유 설치 의존성 경로 사용), `git diff --check` 통과. Chrome에서 `node modules/C/browser.mjs` 통과. 로컬 의존성 미설치 시 NODE_PATH에 MAIN의 node_modules를 지정했다. 클라우드와 외부 요청은 모의 처리했다.
- 변경 전후 재현은 기존 authoring.ts를 임시 파일로 준비한 뒤 `WRITER_BASELINE=원본파일경로 node modules/C/browser.mjs`와 기본 실행을 비교한다. 같은 100 KiB 모의 본문으로 비교 버튼 연속 클릭 시 read 2→1회, 일반 저장은 목록 열기 및 갱신 포함 RPC 4→3회, 추가 본문 read 102400→0바이트였다. 강제 충돌 때만 read 1회 후 재시도 성공. 각 절감량은 별도 read 응답의 본문 기준이며 실제 HTTP 전체 전송량은 측정하지 않았다. 서버 저장 응답 자체에는 여전히 본문이 포함된다.
- 한계는 빈 줄 기반 블록 경계, 변경한 Markdown 블록 내부 서식 정규화 가능성, 전체 문법의 일부에만 해당하는 자동완성과 진단이다. 텍스트 영역에 들어온 값 기준으로 보존하며 파일 인코딩·줄바꿈 자체의 완전한 왕복은 미검증이다. 실제 계정 간 충돌, Safari 및 전체 앱 회귀 검사는 MAIN에서 확인한다. 공통 파일·SQL 변경은 필요 없다. 스테이징·커밋·푸시·배포·운영 DB 변경은 하지 않았다.

## ROUND2

- fork/C · REVIEW. 새 하위 담당은 /root/scan, /root/visual2, /root/test2. 네 번째 생성은 동시 실행 한도로 실패해 C가 통합·예외 처리와 테스트 설정을 맡았다.
- OS-C-001 · modules/C/edit.ts, modules/C/panels.ts에서 중첩 접기와 위키 블록 안의 빈 줄을 보존한다. 닫히지 않은 코드·위키 블록은 교정 후 이동하도록 제한했다.
- OS-C-002 · modules/C/visual.ts에서 같은 블록의 선택 전후 구간도 편집한다. 변환 중 원문 변경을 감지한다. authoring.ts와 modules/C/source.ts에서 기존 .ispr 파일 선택·다운로드 UI에 UTF-8 BOM과 개행 보존을 연결했다. 수정하지 않은 파일은 혼합 개행까지 보존하며 편집 시 첫 개행 형식으로 통일한다. 잘못된 UTF-8과 읽기 도중 변경된 초안은 덮어쓰지 않는다. studio-tools.ts에서 일괄 가져오기 중 제목 중복 파싱을 제거했다.
- OS-C-003 · 기존 로컬 문법 자동완성에 더해 중첩 위키 블록 닫기 수정 제안과 행·유니코드 문자 열 표시를 연결했다. 15,000행 100개 위치 단일 로컬 비교에서 기존 행 계산과 같은 결과로 149.5ms에서 2.9ms로 단축됐다. 담당 런타임의 직접 GitHub 호출은 없고 추가 네트워크 요청도 없다.
- 검증 · node --test modules/C/review.mjs modules/C/round2-test.mjs 13/13, 공유 의존성 경로를 사용한 tsc --noEmit, git diff --check 통과. visual2의 선택 범위 217건 검증도 통과했다.
- MAIN · modules/C/browser.mjs를 Playwright 전용 Chromium headless 설정으로 변경했다. 이번 턴 브라우저 실행 없음. MAIN만 통합 후 해당 스크립트와 실제 Writer 파일 입력·다운로드 및 모바일 화면을 검증한다. 공통 파일 변경·SQL 불필요. 모든 위키 문법의 완전한 시각 변환은 지원하지 않으며 복합 문법은 원문 편집을 유지한다. 설정하지 않은 외부 API 없음.

## ROUND2-4

독립 검토자 `/root/round2_4`가 파일과 클라우드 초안 간 전환 시 이전 저장 대상과 파일 정보가 남는 문제를 확인했다. `authoring.ts`에서 새 원문을 불러오거나 교체를 취소할 때 이전 클라우드 연결·파일명·개행 정보와 대기 중인 읽기를 해제한다. Node 단위 검사 13건과 git diff --check 통과. 저장 대상 전환의 실제 화면 검증은 MAIN에서 수행한다. 브라우저 실행·외부 통신·Git 변경 명령·DB 변경·배포 없음.
