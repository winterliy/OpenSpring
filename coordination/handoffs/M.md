# M · 지식 연결


## OS-M-001 · OS-M-002 · OS-M-003 — REVIEW

- 작업 경로는 `~/OpenSpring-forks/M`, 브랜치는 `fork/M`, 기준은 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`다. 앞선 미착수 기록을 보존했다.
- 독립 검토 에이전트 `/root/m_review`가 읽기 전용으로 기존 관계 조회 중복, 기본 좌표 대량 저장, 한글 정규화 충돌과 Markdown 헤더 중복을 재현했다. 재귀 위임은 없었다.
- 변경 파일은 `workspace.ts`, `modules/M/canvas.ts`, `modules/M/knowledge.ts`, `modules/M/importer.ts`, `modules/M/check.mjs`, `coordination/handoffs/M.md`다.
- M-001은 기존 좌표를 유지하며 이동 경계 제한을 없앴다. 빈 공간 끌기, 확대·축소, 원점, 위치·시점 복원, 문서 및 개인 관계 연결선 표시와 숨김을 추가했다. 이동한 노드의 인접 선만 갱신한다.
- M-002는 Writer의 동기화 블록 메뉴에서 게시 문서의 고유한 제목 문단을 `![[문서#문단]]`으로 삽입한다. 렌더링 시 기존 wiki.ts가 최신 원문을 포함한다. 원문이나 문단이 없을 때 확인 후 해당 참조만 제거하고 실행 취소할 수 있다. 코드 펜스 안은 제외한다. 임의 단락의 영구 ID나 양방향 실시간 편집은 제공하지 않는다. 제목 변경은 자동 추정하지 않는다.
- M-003은 작업공간의 노트 가져오기에 제목·별칭·초안 중복 검사, 한글 NFC, Notion 폴더 ID 제거, BOM·줄바꿈 처리, 기존 헤더 보존을 적용했다. CSV는 표 데이터 변환 없이 코드 블록으로 보존하며 줄 시작에 코드 펜스가 든 CSV는 제외한다. 500개, 합계 5 MB, 파일당 150 KB 제한이다. 기존 studio-tools.ts의 importNotes는 타 담당 파일이어서 유지했다. MAIN과 C가 미사용 함수 정리를 검토하면 된다.

### 검증

- Node 24에서 `node modules/M/check.mjs` 통과. 1,000개 문서의 빈 관계 조회는 2,000회에서 999회로 감소했다. 기존 문서의 동기화 문단 유지, 원문 삭제·문단 삭제, 코드 영역 제외, 한글 중복 및 CSV 보존을 확인했다.
- Playwright 설치 환경에서 `node modules/M/check.mjs --browser` 통과. 이 작업 공간에서는 PLAYWRIGHT_MODULE로 기존 로컬 Playwright 진입점을 지정했다. Chrome에서 전체 요청을 모의 처리해 카드 1,000개, 연결선 갱신, 방향키 이동, 확대 및 위치 복원을 확인했다. 카드 한 개 이동 시 좌표 JSON은 19,369바이트에서 15바이트로 감소했다. 기존 대형 좌표가 이미 저장된 경우 자동 정리하지 않는다.
- 설치된 로컬 TypeScript와 Vite 타입을 연결한 임시 설정으로 workspace.ts 및 M 모듈의 noEmit 검사를 통과했다. 임시 설정은 제거했다. `git diff --check` 통과.
- M 영역에서 GitHub 런타임 호출 및 직접 fetch는 기존과 변경 후 모두 0건이다. 캔버스·블록 참조·가져오기는 기존 문서 배열과 로컬 데이터만 이용한다. 좌표 수치는 저장량이며 네트워크 절감량으로 합산하지 않는다.
- MAIN 통합 시 전체 앱의 Writer 선택·취소, 실제 폴더 선택과 필터 변경, 모바일 터치, 다른 작업공간 모듈과의 회귀 검사를 권한다. DB 변경·외부 발송·스테이징·커밋·푸시·배포는 하지 않았다.

## ROUND2

기준 `8abaec8` · `fork/M` · REVIEW. 기존 1차 변경을 유지했다. 새 하위 작업자 `/root/canvas2`는 캔버스, `/root/imports2`는 CSV, `/root/tests2`는 단위 검사를 담당했다. 네 번째 생성은 동시 한도 때문에 실패해 M이 직접 기준 렌더러와 대조하고 통합했다.

- OS-M-001 · `modules/M/canvas.ts`에서 전체 보기, 필터 결과 자동 표시, 방향키·확대 키·Home, 저장 실패 안내와 중복 쓰기 억제를 추가했다.
- OS-M-002 · `workspace.ts`, `modules/M/knowledge.ts`에서 Writer 동기화 블록의 참조 대상 교체, 현재 문단 복사 후 동기화 해제, 원본을 보존하는 참조 삭제·실행 취소를 연결했다. 같은 제목의 문단이 여럿이면 복사하지 않는다. 머리말 기반 문단만 지원한다. 원문 내부의 추가 참조는 복사 후에도 참조로 남는다. 임의 단락 ID와 자동 이름 변경 추적은 미지원이다.
- OS-M-003 · `modules/M/importer.ts`, `modules/M/csv.ts`에 선택형 CSV 표 변환을 추가했다. 기본은 원문 코드 보존이다. 인용 필드, 줄바꿈, 잘못된 열 수 및 변환 후 용량을 검사한다. 쉼표 구분 UTF-8 기준이다.
- `modules/M/check.mjs`에서 브라우저 실행 경로를 제거했다. `node modules/M/check.mjs`, 임시 로컬 의존성 경로를 사용한 tsc noEmit, `git diff --check` 통과. 1,000건 관계 조회 999회 유지. 신규 네트워크 요청과 GitHub 의존 없음.
- MAIN은 위 여섯 파일과 이 인계서를 함께 검토하고 전용 headless 환경에서 필터·전체 보기, 참조 교체·해제·취소, 실제 CSV 파일 선택을 확인한다. 라우트·DB 변경은 없다. 2차에서는 브라우저와 운영 환경을 사용하지 않았다.

### ROUND2-4 · /root/integration4

네 번째 독립 검토자가 읽기 전용 Node 검사로 `![[문서,이름=봄#소개]]`가 끊긴 참조로 표시되는 오류를 재현했다. `modules/M/knowledge.ts`에서 기준 렌더러와 동일하게 제목과 인자를 분리하고 인자 및 기본값을 참조별로 적용했다. `modules/M/check.mjs`에 같은 문단의 서로 다른 인자와 기본값 회귀 검사를 추가했다. `node modules/M/check.mjs`와 `git diff --check` 통과. 브라우저·외부 통신·DB·배포·Git 변경 명령은 사용하지 않았다.
