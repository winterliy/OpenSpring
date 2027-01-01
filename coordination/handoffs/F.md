# F · 코드박스


## OS-F-001 · OS-F-002 · OS-F-003 — REVIEW

- 위치 `~/OpenSpring-forks/F` · 브랜치 `fork/F` · 시작 SHA `8abaec8dd96c3f90262235418f82cfcfdbb526cc`
- 독립 하위 담당 `/root/fork_f_review`가 `modules/F/review-test.mjs`를 작성하고 5건을 통과했다. 늦은 워커 오류, React 지연 실행, Python 중복 요청·인자 미지원 지적을 반영했다.
- 변경 파일은 `runner.ts`, `runner.css`, `js.worker.ts`, `compiler.worker.ts`, `playground.ts`, `coordination/handoffs/F.md`다. 신규 파일은 `modules/F/suite.ts`, `modules/F/settings.ts`, `modules/F/suite-test.mjs`, `modules/F/browser-test.mjs`, `modules/F/review-test.mjs`다.
- 입출력 설정에서 최대 10개 테스트의 표준 입력, 인자(JS·TS argv, Python sys.argv), 예상 출력 텍스트·파일, 빈 출력 비교를 지정한다. 같은 입력과 인자는 한 번만 실행해 각 기대값과 비교한다. 언어별 설정을 분리했다. Wandbox는 전송 횟수와 확인을 표시하고 표준 입력만 코드와 함께 보낸다. 외부 언어의 실행 인자와 SQL 자동 채점은 지원하지 않는다.
- 로컬 JS·TS·Python은 보조 파일 최대 8개와 본문을 순서대로 합쳐 실행한다. 실행 기록 JSON을 불러와 명시적으로 재실행할 수 있다. 런타임 버전은 저장소 lock과 대조하는 테스트를 추가했다. 사용자 패키지 설치와 import 해석은 지원하지 않는다. 문서에는 합친 코드만 삽입하고 테스트·파일 구성은 JSON에 보존한다.
- 실행 중지·오류·시간 제한 시 워커를 해제한다. 테스트별로 새 VM을 쓰고 같은 묶음에서만 WASM 모듈과 Python 파일을 재사용한다. React 지연 로드 후 중지된 프레임이 다시 나타나지 않게 했고 미리보기는 60초 후 제거한다. 메인 스레드를 점유하는 프레임의 강제 선점은 보장하지 않는다.
- GitHub 런타임 URL은 기존과 변경 후 모두 0개다. Chrome에서 Python 2건 개별 실행 시 Skulpt 요청 4회, 일괄 실행 시 2회로 확인했다. JS 3건(동일 입력 2건 포함)에서 별도 실행 시 소스 61자 × 3에 해당하는 내용을 묶음에서는 워커 메시지 두 건에 각각 61자·0자로 보냈다. 이 값은 워커 간 전달량이며 네트워크 바이트 측정이 아니다.
- Node 24.21.0에서 `node modules/F/suite-test.mjs`, `node modules/F/review-test.mjs`, `node modules/F/browser-test.mjs`, `node_modules/.bin/tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts`, `git diff --check` 통과. 루트 의존성이 없어 브라우저와 타입 검사는 담당 폴더의 격리 복사본에서 오프라인 npm ci로 수행했다. Chrome에서는 로컬 주소만 허용하고 보조 파일, 예상 파일, 저장과 재실행, Python 인자, TS 중지·시간 초과, React 취소·sandbox·미리보기 만료를 검증했다. 외부 컴파일러는 모의 요청만 검증했다.
- MAIN에서 위 세 테스트와 기존 전체 회귀 검사를 함께 실행하고 작업 상태를 반영해 주세요. 비결정적 프로그램은 동일 입력의 독립 반복이 필요하면 별도로 실행해야 한다. DB·공통 설정 변경 없음. 복구는 위 변경 전 소스와 대응 신규 모듈을 한 단위로 되돌린다. 스테이징·커밋·푸시·배포 없음.

## ROUND2

- REVIEW · fork/F · 기준 8abaec8dd96c3f90262235418f82cfcfdbb526cc. 1차 작업과 기록을 유지했다.
- 새 하위 담당은 /root/preview, /root/grading, /root/tests다. 네 번째 /root/review2는 동시 실행 한도로 생성되지 않아 Fork F가 직접 통합·예외 처리를 검토했다.
- OS-F-001 · runner.ts, modules/F/settings.ts, sql.worker.ts에서 입력·인자 파일과 SQL 다중 채점을 연결했다. SQL은 JSON 배열의 위치 인자를 바인딩하고 결과 행을 탭과 개행으로 비교한다. 동일 실행 묶음에서 SQL 원본과 행을 첫 메시지에만 보내고 초기화한 엔진을 재사용한다. 각 테스트의 DB는 분리하고 결과 셀 조회를 한 번으로 제한했다. js.worker.ts, compiler.worker.ts는 출력이 16,000자를 넘으면 잘린 답안을 채점하지 않고 오류 처리한다.
- OS-F-002 · modules/F/suite.ts와 설정 화면에 SQL.js 버전 고정, 보조 파일 순서 변경, JS·TS의 로컬 .cjs 모듈 로더를 추가했다. 프로젝트에 포함된 모듈만 require("./파일.cjs")로 불러오고 실행별로 캐시한다. GitHub 호출과 외부 패키지 자동 조회는 없다. Python·SQL은 순차 결합 방식이고 임의 패키지 설치, 외부 컴파일러별 명령행 인자, 원격 컴파일 결과는 검증 범위 밖이다.
- OS-F-003 · playground.ts는 React 런타임 번들을 공유하고 초기화 실패 시 재시도한다. 프레임 권한을 제한하고 화면 제거·중지 시 관찰자와 타이머를 정리한다. 동기 무한 루프의 강제 선점은 보장하지 않는다.
- 검증 · node modules/F/suite-test.mjs, node modules/F/sql-test.mjs, node modules/F/review-test.mjs (5건), TypeScript 무출력 검사 및 git diff --check 통과. SQL 테스트는 공유 의존성의 sql.js를 격리된 메모리에서 사용했다. 하위 검증은 React 모의 실행 2회 번들 준비 1회, QuickJS 5건, 원격 응답 모의 2건 통과. 2차 브라우저 실행과 외부 전송은 없었다.
- MAIN 전용 후속 검증 · 통합 후 위 Node 검사와 node modules/F/browser-test.mjs를 실행한다. 해당 스크립트는 Playwright 기본 Chromium headless로 변경했다. SQL 채점 UI와 .cjs 프로젝트 저장·재실행을 화면에서도 확인한다. 별도 라우팅·DB 변경·신규 패키지는 없다. Git 변경 명령·커밋·푸시·배포 없음.

## ROUND2-4

- 새 독립 리뷰 담당 `/root/round2_fourth`가 읽기 전용으로 파일 선택자 일치와 Windows CRLF가 argv에 남는 오류를 확인했다.
- Fork F가 modules/F/settings.ts에서 파일 입력의 정규화된 textarea 값을 저장하고 modules/F/suite.ts의 JSON 복원에서 입력·인자·기대값의 CRLF와 CR을 LF로 통일했다.
- modules/F/suite-test.mjs에 혼합 줄바꿈 회귀 사례를 추가했다. node modules/F/suite-test.mjs와 git diff --check 통과. 브라우저·외부 통신·DB·Git 변경·배포 없음.
