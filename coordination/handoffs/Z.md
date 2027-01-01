# Z · 통합 품질


## OS-Z-001 · OS-Z-002 · REVIEW

- 경로 `~/OpenSpring-forks/Z`, 브랜치 `fork/Z`, 기준 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`.
- 하위 ID `/root/z_review`가 독립 검토와 두 스크립트 문법 검사를 마쳤다. 성공 시 레이블 중복 조회, 화면 크기·오류 리스너 잔류, macOS 단축키 차이를 확인했다. 저장 검증에 필요한 두 새로고침은 유지했다.
- `scripts/studio-test.mjs`에서 성공 시 레이블 조회를 제거하고 실패 위치를 번호로 표시한다. 단축키와 선택 범위를 조정하고 테스트 종료 시 화면과 리스너를 복구한다. `scripts/runner-test.mjs`는 실행 결과를 한 번 읽으며 SQL 표와 일반 텍스트 시간 초과를 포함한다.
- 신규 `modules/Z/check.mjs`, `modules/Z/README.md`에 오프라인 검사와 재현 절차를 담았다. 모의 버튼 42개 기준 개수·레이블 조회는 변경 전 43회·412바이트, 변경 후 1회·2바이트다. JSON 반환값 기준이며 실제 HTTP 절감량은 미측정이다.
- 두 스크립트 node --check, node modules/Z/check.mjs 4건, git diff --check 통과. 담당 두 스크립트에 GitHub 직접 호출이 없음을 확인했다. 앱 전체의 간접 의존성은 별도 검토가 필요하다.
- 이 작업 공간에는 Playwright가 없고 외부 발송 금지로 실서비스 테스트는 실행하지 않았다. MAIN에서 Chrome 통합 및 Firefox·WebKit 검증과 CI에 node modules/Z/check.mjs 연결을 요청한다. DB 변경 없음. 복구 시 두 스크립트의 이번 수정만 되돌리고 추가 검사 연결을 해제한다.

## ROUND2

- `fork/Z` · OS-Z-001, OS-Z-002 · REVIEW. 기존 결과를 유지했다.
- 하위 ID `/root/z_perf`는 전송량·중복·GitHub 호스트 집계, `/root/z_docs`는 작업서와 문서 예제 검증, `/root/z_runner`는 Runner 성공·실패 경로 테스트를 맡았다. 4번째 생성은 동시 실행 한도에 걸려 브라우저 비교표와 통합은 Z가 직접 구현했다.
- OS-Z-001 · `scripts/studio-test.mjs`, `scripts/runner-test.mjs`에서 `modules/Z/report.mjs`를 연결했다. 실패도 기록하며 새로고침 전후 문서의 측정값을 합산한다. `modules/Z/matrix.mjs`는 브라우저별 결과와 미측정을 구분한다. `modules/Z/runner.test.mjs`는 언어 전환·DB 지속성·미리보기·SQL 결과 누락 시 중단을 모의 검증한다.
- OS-Z-002 · `modules/Z/perf.mjs`, `perf.test.mjs`, `report.test.mjs`, `docs.test.mjs`, `README.md`에 전송량·중복·자동 GitHub 호출 점검과 문서 검증 및 재현 방법을 추가했다. URL을 로그에 기록하지 않는다. 기존 42개 선택지 조회 43회에서 1회로 감소한 기준도 재검증했다.
- `node --test modules/Z/check.mjs modules/Z/*.test.mjs` 14건 통과. `git diff --check` 통과. 실제 네트워크 전송량 절감과 브라우저 간 동작 차이는 미측정이다. 브라우저·외부 호출·DB 작업 없음.
- MAIN은 두 스크립트와 modules/Z 전체를 함께 통합한다. MAIN 전용 headless Chromium 실행 로그를 `node modules/Z/matrix.mjs < run.log`로 읽는다. Resource Timing의 캐시·교차 출처·버퍼 제약으로 전송량은 관측치다. Firefox·WebKit은 미측정 상태로 유지한다.

### ROUND2-4 · 독립 검토

- 하위 ID `/root/z_round2_4`가 최초 성능 측정 실패 시 Runner와 보고서 출력이 모두 생략되는 오류를 읽기 전용 모의 검사로 재현했다.
- `modules/Z/report.mjs`에서 최초 측정 오류를 격리해 본 검사를 계속하고 incomplete로 기록한다. `modules/Z/report.test.mjs`에 재현 사례를 추가했다.
- 오프라인 Node 검사 15건과 git diff --check 통과. 브라우저 및 외부 통신 없음.
