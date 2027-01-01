# L · 데이터베이스


## OS-L-001 · OS-L-002 · OS-L-003 · REVIEW

- 작업 공간 `~/OpenSpring-forks/L` · 브랜치 `fork/L` · 기준 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`.
- 독립 검토 에이전트 `/root/lcheck`가 `modules/L/independent-test.mjs`를 작성했다. 동점 내림차순 순서가 뒤집히는 문제와 긴 연쇄의 계산 결과가 행 순서에 따라 달라지는 문제를 재현했다. 방향별 안정 정렬과 명시적 스택으로 수정한 뒤 9건 모두 통과했다.
- 수정 파일은 `rich.ts`, `rich.css`, 이 인계서다. 신규 파일은 `modules/L/model.ts`, `modules/L/views.ts`, `modules/L/independent-test.mjs`, `modules/L/browser-test.mjs`, `modules/L/measure.mjs`다.
- Writer의 관계표 예제에서 첫 열은 키다. B열에 쉼표로 연결할 키를 적고 `=ROLLUP(B,C,SUM)`으로 해당 행 C열을 집계한다. AVG·MIN·MAX·COUNT 지원. 같은 연결은 한 번만 집계하며 누락·모호한 키와 수식 순환은 —로 표시한다. COUNT는 연결 행 수다.
- 네 보기는 원본 인덱스를 공유한다. 임시 변경을 적용하면 전체 표의 수식·관계와 검색 캐시를 갱신하고 필터 뒤에 숨은 행도 참조한다. 문서 원본은 자동 게시하지 않는다. 블록 복사로 Writer에 붙여넣고 기존 권한 경로로 저장한다.

### 검증

- Node 24에서 `node --test modules/L/independent-test.mjs` 9/9 통과. 1,000행 양방향 연쇄·순환·누락·중복·50열 경계·필터와 정렬·편집·캐시를 검사했다.
- `node modules/L/measure.mjs`로 1,000행 같은 질의 4회와 정렬 결과를 기존 비교 방식과 대조했다. 원본 셀 읽기 47,452회 → 2,000회, 같은 일련의 질의 반복 시 추가 0회. DOM 비용이나 실제 통신 바이트 측정값은 아니다.
- `node modules/L/browser-test.mjs`로 Chrome 390×844에서 필터·그룹·정렬, 네 보기의 수정과 롤업, 잘못된 입력 거부·취소·복사 대체 경로를 검증했다. 별도 서버 없이 로컬 모듈을 가로채 로드했고 외부 요청 0건이다. 기존 dataset 역시 GitHub 조회가 없었다. 데이터는 브라우저에서만 처리하므로 네트워크 전송량은 양쪽 모두 0이다.
- 이 작업 공간에는 node_modules가 없어 MAIN 설치본을 읽기 전용으로 사용했다. 브라우저 검사는 `NODE_PATH=../../OpenSpring/node_modules node modules/L/browser-test.mjs`로 실행하고, TypeScript는 같은 설치본으로 경로를 매핑해 rich.ts 및 의존 모듈을 검사했다. 타입 오류 0건. `git diff --check` 통과.

### 한계와 MAIN 요청

- 단일 dataset 블록 범위다. 첫 열 키를 직접 바꾸면 기존 연결 이름도 수정해야 한다. 다른 문서와의 관계, 영구 동기화, blocks.ts의 독립 ui/database 위젯 변경은 포함하지 않았다. GitHub·운영 DB·SQL·외부 발송 변경 없음.
- MAIN에서 위 세 검사와 전체 빌드·기존 브라우저 회귀 검사를 진행하고, Writer에서 관계표 삽입·블록 붙여넣기·재열람까지 확인 바란다. 스테이징·커밋·푸시·배포는 실행하지 않았다.

## ROUND2

- fork/L · 8abaec8 · REVIEW. 1차 결과 유지. 신규 하위 ID는 /root/links, /root/draft, /root/dates다. 네 번째 생성은 동시 한도에 걸려 Fork L이 직접 통합 검사를 작성했다.
- OS-L-001 · modules/L/links.ts와 rich.ts에서 고유 키 변경 시 해당 ROLLUP 관계 열만 갱신한다. 중복 키와 유효하지 않은 참조 이름은 거부한다.
- OS-L-002 · modules/L/round2-test.mjs에 필터·정렬 후 그룹 인덱스, 관계 키 수정과 롤업 재계산, 잘못된 날짜 및 원문 보호 검증을 추가했다. 기존 순환·1,000행 연쇄 테스트 유지.
- OS-L-003 · modules/L/views.ts에서 타임라인 날짜 검증, 포커스 복귀와 키보드 저장을 개선했다. rich.ts에서 최근 20회 편집 취소와 Writer 원문 반영을 연결했다. modules/L/source.ts, modules/L/writer.ts는 직렬화·크기 제한과 원본 대조를 담당한다. 독자는 임시 편집과 복사만 가능하며 Writer에서는 사용자 클릭 시 일치하는 단일 dataset 펜스에만 반영하고 input 이벤트를 보낸다. 자동 게시 없음.
- node --test modules/L/independent-test.mjs modules/L/round2-test.mjs 12/12, modules/L/*.ts 타입 검사, git diff --check 통과. node modules/L/measure.mjs 셀 조회 47,452 → 2,000 → 반복 0. 데이터셋 GitHub 런타임 호출과 서버 전송 없음.
- MAIN 검증 요청 · modules/L/browser-test.mjs를 전용 headless Chromium용으로 수정했다. 이번 턴에는 브라우저를 실행하지 않았다. MAIN에서 Writer 미리보기 편집·취소·원문 반영과 초안 저장을 검증 바란다. 중복 표, 변경된 원문 및 비표준 펜스는 직접 복사로 처리한다. 동일 표 내부 관계만 지원하며 별도 DB 변경·공통 라우팅은 필요 없다.

## ROUND2-4

- 새 읽기 전용 검토자 `/root/round2review`가 동일한 표를 물결표와 백틱 펜스로 각각 작성하면 다른 표 원문이 수정될 수 있음을 Node 메모리 검사로 재현했다.
- `modules/L/writer.ts`에서 비표준 dataset 펜스도 중복 검사에 포함했다. 일치하는 비표준 표가 있으면 원문 반영을 중단하고 수동 복사로 안내한다.
- `modules/L/round2-test.mjs`에 혼합 펜스와 역순 사례를 추가했다. Node 단위 검사 12/12 통과. 브라우저·외부 통신·Git 변경·DB·배포 없음.
