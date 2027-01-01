# Y · OS-Y-001 본문 바로가기

- 기준 커밋 `8e9c152` · MAIN 검토 요청
- `index.html`에 첫 번째 키보드 이동 대상인 본문 바로가기를 두었다. `main.ts`는 해시 변경 시 경로를 처리하고 `main`의 자식만 교체하므로 고정된 `main`에 포커스와 스크롤을 이동한다.
- `style.css`에서 포커스 시 링크를 표시하고 작은 화면에서도 본문 윤곽선을 안쪽에 그린다.
- `git diff --check` 통과. Playwright Chrome으로 실제 HTML과 스타일에 모의 헤더·본문을 넣어 390px 어두운 테마와 1280px 밝은 테마에서 검사했다. 첫 Tab으로 링크 노출, Enter로 본문 포커스와 스크롤 이동, 검색 해시 유지, 다음 Tab으로 본문 버튼 이동을 확인했다.
- MAIN 통합 시 실제 문서와 Writer 화면에서도 순서를 확인한다. 스크린 리더 낭독, 모달 포커스 복귀, 고대비 모드, 200% 확대 시 레이아웃, PWA 오프라인 접근은 별도 검증 대상이다. DB 변경은 없다.

## OS-Y-002 · OS-Y-003 후속 인계 — REVIEW

- 경로 `~/OpenSpring-forks/Y`, 브랜치 `fork/Y`, 기준 `8abaec8`. 독립 검토자 ID `/root/y_review`는 기존 본문 포커스와 해시 유지를 정적 확인하고 입력 포커스 억제, 강제색·화면 이동 안내·루트 SW 부재를 확인했다. 하위 파일 변경 없음.
- `index.html`의 문서 제목 변경을 150ms 동안 합쳐 별도 status 영역에 안내한다. `style.css`에 터치 최소 크기·키보드 포커스와 강제색 윤곽선을 추가했다. 기존 건너뛰기 링크는 유지했다.
- `modules/Y/build.mjs`, `modules/Y/package.mjs`, `modules/Y/worker.js`는 Vite 결과에 앱 매니페스트와 동일 배포 경로의 서비스 워커를 추가한다. 공개 HTML·아이콘·매니페스트·해시가 붙은 진입 JS/CSS만 설치 시 저장한다. 요청 중복은 Set으로 제거한다. 해시 파일은 캐시 우선, 홈 문서는 네트워크 실패 시 정적 HTML만 사용한다. 쿼리, 인증 헤더, API, 회원 데이터, 타 출처와 POST는 처리하지 않는다. 기존 앱의 localStorage 정책은 그대로다. 담당 파일에는 변경 전후 GitHub 직접 API 의존이 없다.
- MAIN 연결 요청: `npm run build` 직후 산출물 업로드 전 `node modules/Y/build.mjs` 실행을 공통 빌드에 추가하고 `node modules/Y/test.mjs`를 검사에 포함한다. 빌드 연결 전에는 PWA가 활성화되지 않는다. DB 변경 없음.
- `git diff --check`, `node modules/Y/test.mjs` 통과. 4바이트 모의 파일 10회 무캐시 40바이트 대비 설치 후 0바이트·0회 네트워크 접근. 설치 비용과 브라우저 HTTP 캐시는 비교에서 제외했다. 오프라인 탐색, 외부·인증·쿼리·POST 제외, 동일 빌드 반복, 이전 캐시 정리를 Node에서 모의 검증했다.
- 이 작업 공간에는 node_modules가 없어 실제 Vite 산출물·모바일 브라우저·화면 낭독기 검증은 미수행. SVG 아이콘 설치 호환성, 앱 업데이트 전환과 첫 오프라인 시작을 MAIN에서 검증해야 한다. 전체 위키·동적 모듈·회원 기능 오프라인 사용은 보장하지 않는다. 담당 외의 GitHub 의존 제거는 AJ와 MAIN 범위다.

## ROUND2

Fork Y · fork/Y · 기준 8abaec8 · REVIEW

- OS-Y-001. index.html 기존 건너뛰기 동작을 modules/Y/a11y-test.mjs에서 모의 실행했다. 해시 유지, 기본 동작 차단, 본문 포커스와 스크롤 순서가 통과했다.
- OS-Y-002. style.css에 모바일 안전 영역과 입력 포커스, 강제색 선택·비활성 상태, 동작 줄이기 시 즉시 스크롤을 적용했다. 제목 변경을 합친 상태 안내도 Node 모의 검사로 검증했다.
- OS-Y-003. modules/Y/icons.mjs가 자체 브랜드 PNG 두 크기를 생성한다. modules/Y/package.mjs에서 설치 아이콘과 캐시 목록을 연결했다. modules/Y/worker.js는 정적 자산만 허용하고 no-store·인증·범위 요청을 건너뛴다. 캐시 장애 시 네트워크 전환, 5xx 시 홈 셸 복구를 추가했다. modules/Y/test.mjs의 설치·정리·PNG·비공개 요청 제외 검사 통과. 4바이트 모의 파일 열 번의 무캐시 전송량 40바이트, 준비된 캐시에서 0바이트다. 담당 경로에 자동 GitHub 호출 없음.
- 신규 하위 ID /root/pwa_icons, /root/y_css, /root/worker_errors가 각각 아이콘, 모바일 CSS, 워커 예외를 맡았다. 네 번째 생성은 스레드 한도로 거절되어 Y가 직접 테스트와 통합을 맡았다.
- node modules/Y/a11y-test.mjs, node modules/Y/test.mjs, git diff --check 통과. 브라우저 실행과 Git 변경 명령은 수행하지 않았다.
- MAIN은 Node 24에서 Vite 빌드 직후 node modules/Y/build.mjs를 실행해 dist에 등록 스크립트·매니페스트·워커·PNG를 포함하고 실제 설치 및 키보드·고대비·화면 낭독을 검증해야 한다. 실제 사용자 환경과 전체 동적 문서 오프라인 동작은 미검증이다. DB 변경 없음.

## ROUND2-4

신규 독립 검토자 ID `/root/y_fourth`가 읽기 전용으로 확인했다. fork/Y 기준 Vite의 `--base=./`와 해시 파일 정규식은 호환된다. 배포 차단 요인은 package.json 및 .github/workflows/pages.yml에 후처리 호출이 없는 점이다. MAIN에서 Vite 빌드 직후, 산출물 업로드 전에 `node modules/Y/build.mjs`를 한 번 연결해야 한다. Y 소유 코드에서는 수정할 오류를 확인하지 못했다. 브라우저·외부 통신·Git 변경·DB·배포 작업 없음.
