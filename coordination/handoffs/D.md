# D · 문서 컴포넌트


## OS-D-001 · OS-D-002 · OS-D-003 — REVIEW

- 작업 경로 `~/OpenSpring-forks/D`, 브랜치 `fork/D`, 기준 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`. MAIN만 통합한다.
- 하위 에이전트 `/root/review_d` 1명이 독립 검사 작성·실행을 맡았다. 390px에서 키보드 예시 42종(조작 38종, 정적 4종) 통과. 스피너와 단계 전환 시 포커스 손실 및 메뉴 상태 누락을 발견하고 수정 후 재검증했다.
- 수정 대상은 `blocks.ts`, `features.css`, `coordination/handoffs/D.md`이며 신규 파일은 `modules/D/keyboard-test.mjs`, `modules/D/mobile-test.mjs`다. 로컬 테스트용 node_modules는 전달 대상에서 제외한다.
- 탭·세그먼트에 좌우·Home·End 조작, 단계 끝에서 반대 버튼으로 포커스 이동, 스낵바 취소·스피너 처리 시 포커스 유지, 펼침 상태와 컨트롤 이름을 추가했다. 좁은 화면에서 긴 배지와 버튼의 줄바꿈 및 입력 폭을 조정했다.
- 데이터베이스는 저장본을 한 번만 읽고 형식이 잘못되면 원본을 안내와 함께 표시한다. 원본 복원 시 중간 저장 없이 키만 지운다. 상태·날짜별 카드는 한 번 순회하며 묶는다. D 범위에서 런타임 GitHub 호출은 발견되지 않았다.

### 검증

Node 24, Playwright Chrome. 루트에 의존성이 없는 이 작업 공간에서는 modules/D 아래에 Playwright를 오프라인 설치했다. 네트워크를 차단한 독립 브라우저에서 아래 명령을 실행했다.

- `node modules/D/keyboard-test.mjs` 통과. 클립보드·SQL은 모의 구현이다. 날짜·색상은 포커스만 확인했다. OS 파일 선택창을 열지 않고 Enter 활성화 후 모의 파일을 주입했다.
- `node modules/D/mobile-test.mjs` 통과. 320·390·760px에서 가로 넘침 0px. 목차 모의 마크업과 접기·탭·콜아웃·인용·배지·다단·진행률, 실제 rich.ts 데이터셋의 빈 점수·빈 추이·0·누락값 추이·상수 추이를 검사했다. 빈 점수는 색상 없음, 0은 하한 미만, spark(1,,3)은 오류 표시, 빈 셀은 빈 상태였다.
- `node modules/D/mobile-test.mjs <기준판 blocks.ts 경로>`로 동일한 60행·60그룹에서 비교했다. 저장본 읽기 2→1회, 보드 그룹 키 읽기 3,660→60회, 원본 복원 저장/삭제 1/1→0/1회, 화면 카드 수 60→60개, 외부 요청 0→0건이었다. 자체 네트워크 전송량은 양쪽 모두 0이다. 실행 시간이나 전체 앱 전송량 측정치는 아니다.
- `modules/D/node_modules/.bin/tsc --noCheck --noEmit --target esnext --moduleResolution bundler --module esnext blocks.ts` 구문 검사와 `git diff --check` 통과.

### 한계와 통합 요청

MAIN에서 전체 타입·빌드 및 실제 문서의 목차 생성과 이동, SQL 실행기, 스크린 리더를 검증한다. rich.ts는 L 소유이므로 수정하지 않았다. 인자 없는 문자열 spark()는 기존 파서가 일반 텍스트로 표시하므로 별도 요구 시 L과 조율한다. DB 변경과 운영 조치는 없다.

## ROUND2

기준 `8abaec8` · `fork/D` · REVIEW. 하위 3명은 `/root/empty`(셀 처리), `/root/mobile`(모바일 레이아웃), `/root/celltests`(Node 검사)다. 네 번째 생성은 동시 실행 한도로 실패해 본인이 키보드 검토와 통합을 맡았다.

- OS-D-001 · `blocks.ts`의 스낵바를 키보드로 열면 실행 취소로 이동한다. 취소하거나 버튼에 머문 채 시간이 끝나면 원래 버튼에 포커스를 돌리고 재사용할 수 있다. 기존 toast의 반환 형식은 유지한다. `modules/D/keyboard-test.mjs`에 키보드 포커스 검증을 반영했다.
- OS-D-002 · `features.css`에서 긴 레이블·배지·비교단 줄바꿈과 키보드 포커스 표시·스크롤 여백을 개선했다. `modules/D/mobile-test.mjs`에 통합판 L 모델·보기와 행 편집 열을 고려했다. 두 브라우저 검사는 MAIN의 Playwright 전용 Chromium headless로만 실행하도록 바꿨다.
- OS-D-003 · `modules/D/cells.ts`의 renderEmptyCell은 빈 점수의 조건부 클래스를 제거하고 빈 spark()·공백 인자에 접근 가능한 대체 문구를 제공한다. 0과 부분 누락·유효 차트는 원래 렌더러가 처리한다. 하위 초안의 전체 표 재탐색을 없애 행 생성 시 한 번만 판별한다. GitHub 호출 및 네트워크 요청 추가 없음.
- MAIN 연결 필수 · L 소유 `rich.ts`에는 손대지 않았다. L이 동일한 처리를 이미 넣었는지 확인하고, 없으면 `import { renderEmptyCell } from "./modules/D/cells";` 추가 후 dataset 내부 r.forEach에서 tr.insertCell() 직후, 통계 누적과 spark 파싱 전에 `if (renderEmptyCell(cell, text)) return;`을 추가한다. 연결 후 공백 추이와 0점이 있는 표를 정렬하고 다시 확인한다.
- `node --test modules/D/cells-test.mjs` 3건 통과, 두 브라우저 스크립트 `node --check` 통과, MAIN 의존성 경로를 지정한 로컬 TypeScript 검사와 git diff --check 통과. 이번 차수는 브라우저 실행 금지로 실제 화면 재검증을 하지 않았다. MAIN에서 42종 및 320·390·760px을 재검증한다. DB 변경 없음.

### ROUND2-4 · /root/review_d4

네 번째 독립 읽기 전용 리뷰를 완료했다. L의 computeTable은 spark()와 spark(  )를 그대로 전달하지만 기존 모바일 검사는 두 경우를 입력하지 않아 렌더러 연결 누락을 감지하지 못했다. `modules/D/mobile-test.mjs`에 두 행과 대체 표시(—) 및 aria-label 검사를 추가했다. Node 구문 검사와 셀 단위 검사 3건 통과. 브라우저는 실행하지 않았다. MAIN에서 위 ROUND2의 rich.ts 호출을 연결해야 이 두 통합 검사가 통과한다.
