# O · 개인 기록


## OS-O-001~004 · REVIEW 요청

- 경로 `OpenSpring-forks/O` · 브랜치 `fork/O` · 시작 기준 `8abaec8` (MAIN Phase 0 기준)
- 하위 검토자 `/root/o_review`가 독립 테스트 `modules/O/review.test.mjs` 작성. 매주 반복이 다른 요일의 연간 기념일에도 발생하는 오류를 재현하고 수정 후 서울·뉴욕·UTC에서 19개씩 통과했다.
- 변경 파일은 `my.ts`, `my.css`, `planner.ts`와 `modules/O/{records.ts,sharing.ts,review.test.mjs,browser.mjs}`, 이 인계서다. 다른 작업 영역과 운영 DB를 변경하지 않았다.
- OS-O-001. 매일·매주·매월·매년 및 종료일, 월말·윤년 건너뛰기, 할 일 완료·취소. 본문 첫 줄에 [OS-cal-v1] 메타데이터를 넣으며 8천 자 상한에 포함한다. 기존 일반 기록은 계속 읽는다. 완료·편집·삭제는 반복 전체에 적용한다. 공유는 별칭으로 선택한 날짜의 Writer 공동 초안 사본을 생성하며 원본은 비공개다. 기존 notebook RPC로 사본 권한을 취소한다. 내려받은 사본과 별도 복제는 회수할 수 없다. 실시간 공유 캘린더는 제공하지 않는다.
- OS-O-002. 종류별 수동 동기화, 같은 계정 탭 변경 알림, 제목·본문·날짜 검색, 다이어리·여행 전체 기간 보기. 원격 동시 편집의 버전 검사는 기존 스키마에 없으며 마지막 저장이 우선한다.
- OS-O-003. 기간과 소유자 필터, created_at과 id 정렬, 500건 단위 페이지 조회·ID 중복 제거, 50건씩 화면 추가. 요청 중 계정 변경·부분 실패 시 합계를 노출하지 않는다. 동시 삽입·삭제 중 일관된 DB 스냅샷은 보장하지 않는다. 서버 페이지 한도 500건 이상 전제. account.ts의 별도 계정 카드 1,000건 제한은 AC 인계 필요.
- OS-O-004. 기간별 가계부 수입·지출·잔액 BigInt 합산과 기기·계정·기간별 로컬 예산. 여행 수첩 저장은 동일 입력 재저장 확인 및 탭 알림 추가. 실제 예약·결제 기능 없음.
- GitHub 직접 호출은 기존과 변경 후 담당 파일 모두 0개다. 개인 기록은 Supabase와 브라우저만 사용한다. 저장 시 ID만 받아 목록에 반영하고 삭제 후 전체 재조회하지 않는다. 빈 INSERT 응답과 기간 이동은 재조회한다.
- 모의 1,501건 중 최근 1,000건은 조회 대상 월 밖, 대상 월은 501건으로 구성했다. 기존 GET 1회로 194,781바이트·해당 월 0건, 개선 후 GET 2회로 98,592바이트·501건을 집계했다. 압축 전 JSON 본문 기준 약 49.4% 감소이며 운영 측정치는 아니다. 같은 기간 검색 추가 GET 0회, ID 반환 메모 저장 후 추가 GET 1회에서 0회. 10,001건 고액 합계도 검증했다.
- 검증 명령은 `node --test modules/O/review.test.mjs`, `node modules/O/browser.mjs`, `node_modules/.bin/tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts`, `git diff --check`다. Chrome 모의 응답에서 메모 저장, 다이어리 전체 검색, 반복 일정, 사본 공유·취소, 예산과 여행 기록을 확인했다. 실서비스 요청·메일 발송·운영 DB 시험은 하지 않았다. MAIN 통합 시 신규 테스트의 CI 등록과 전체 회원 흐름 검증을 요청한다. 스테이징·커밋·푸시·배포는 하지 않았다.

## ROUND2

경로 `OpenSpring-forks/O` · 브랜치 `fork/O` · REVIEW 요청. 기존 인계의 개인 경로만 상대 표기로 정리했다. 신규 하위 3명 실행 후 네 번째 생성은 동시 실행 한도로 거부돼 동기화·통합 역할을 직접 수행했다.

- OS-O-001 · `/root/shares`가 `modules/O/sharing.ts`에 받은 일정 사본의 요청 시 본문 조회와 일반 텍스트 표시, 취소 실패 안내·재시도, 계정 전환 시 모달 닫기를 구현했다. 기존 notebook RPC로 사본을 공유하며 원본은 비공개다. 취소 전 다운로드한 사본을 회수할 수는 없다.
- OS-O-002 · 본인이 `my.ts`, `modules/O/sync.ts`, `modules/O/sync.test.mjs`에서 메모·다이어리 탭 간 갱신을 연결했다. 같은 계정과 종류의 변경 신호 50개를 한 번으로 합치고, 편집 중에는 연기한다. 60초 이상 경과 후 화면 복귀 시 자동 갱신한다. 실시간 타이핑 전송이나 다른 기기와의 동시 수정 충돌 병합은 하지 않는다.
- OS-O-003 · `/root/paging`의 `modules/O/records.ts`, `modules/O/page.test.mjs`를 본인이 my.ts에 연결했다. 첫 응답에서만 정확한 건수를 요청해 500건 단위 1,000건 조회를 3회에서 2회로 줄였다. 서버 제한 100건에서도 1,001건을 11회로 모두 읽는다. 중복·조기 종료 시 부분 합계를 거부한다. 서버가 총건수를 생략하면 기존 페이지 길이에 의존한다. 여러 요청 사이의 동시 쓰기에 대해 트랜잭션 스냅샷은 보장하지 않는다.
- OS-O-004 · `/root/trip`이 `planner.ts`에서 계정 변경·중복 저장을 방지하고 입력 초과를 잘라내지 않고 안내하며 네트워크 실패 시 저장 버튼을 복구한다. 예산은 기기별 저장이다. 결제·예약은 수행하지 않는다.
- 검증 · `node --test modules/O/*.test.mjs` 25개 통과, `node_modules/.bin/tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts`와 `git diff --check` 통과. 담당 코드의 GitHub 자동 호출 0건. 2차에 브라우저·운영 DB·외부 발송·Git 변경 명령은 사용하지 않았다.
- MAIN · 기존 인계 파일과 신규 파일을 함께 통합한다. `modules/O/browser.mjs`의 일반 Chrome 지정을 제거했다. MAIN만 Playwright 전용 Chromium headless로 해당 모의 검사와 회원 회귀 검사를 실행한다. 추가 DB 마이그레이션은 없다. 계정 카드 별도 집계는 AC 담당이다.

## ROUND2-4

네 번째 신규 하위 에이전트 `/root/o_fourth`가 읽기 전용으로 통합 경로를 검토했다. 가계부 모의 응답에 Content-Range가 없어 서버 제한이 500건 미만일 때의 전체 건수 처리가 실행되지 않는 검증 누락을 확인했다. `modules/O/browser.mjs`에서 페이지당 250건 제한과 첫 응답의 정확한 전체 건수를 모의하고, 501건을 3회로 조회한 뒤 검색 시 추가 요청이 없는지 검사하도록 수정했다. 공유 취소 경로의 명백한 차단 오류는 발견되지 않았다. `node --check modules/O/browser.mjs`, 페이지 단위 검사 5개, `git diff --check` 통과. 브라우저는 실행하지 않았으며 실제 통합 확인은 MAIN에 인계한다.
