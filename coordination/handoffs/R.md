# R · 지식·지원


## OS-R-001 · OS-R-002 · OS-R-003 — REVIEW

- 작업 경로는 `~/OpenSpring-forks/R`, 브랜치는 `fork/R`, 시작 SHA는 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`다.
- 독립 검토 에이전트 ID는 `/root/r_review`다. SQL의 채택 권한과 응답자·폼 작성자 RLS, 기존 폼 내려받기 중복 조회와 익명 폴링, 공개 답변 표시를 점검했다. 재귀 생성과 운영 접속은 없었다. 로컬 코드 그래프는 소켓 EPERM으로 소스·마이그레이션을 직접 대조했다.
- 변경 파일은 `forum.ts`, `publish.ts`, `modules/R/forms.ts`, `modules/R/education.ts`, `modules/R/check.mjs`, `coordination/handoffs/R.md`다. 신규 모듈은 publish.ts에서 직접 가져온다.

### 동작

- Q&A와 전문가 게시물에서 제목으로 내부 검색과 지식백과로 이동한다. Q&A에서는 기존 작성자 채택 RPC를 유지하고 공개 답변 채택 건수를 요청 시에만 표시한다. 채택 여부는 댓글에 관계 조회로 포함한다.
- 폼은 한 줄에 한 문항이다. `단일|참석|예|아니요` 다음 줄에 `?1=예|복수|요일|월|수`를 넣으면 앞 문항이 예일 때만 묻는다. 보이지 않는 답은 즉시 지우고 제출에서 제외한다. 복수 응답은 보기별로 집계한다. 작성자만 화면의 최근 300건 통계와 JSON을 받는다. 참여자는 자신의 응답 1건만 요청한다. 폼 자동 조회를 수동 새로고침으로 바꿨다. 댓글은 보일 때만 갱신한다.
- 교육 글에 `시험|질문|2|오답|정답`을 넣으면 읽기 확인과 전 문항 정답으로 수료한다. 진행 상태와 선택은 기기·회원·자료 버전별로 보관한다. 고객센터는 공개 문의의 대기·회원 답변·작성자 보충·종료를 구분한다.
- 담당 런타임에서 GitHub 직접 요청은 기존에도 없었고 새로 도입하지 않았다. 내부 경로와 Supabase를 사용한다.

### 검증

- `npm ci --offline --ignore-scripts --no-audit --no-fund --logs-max=0` 후 `node_modules/.bin/tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts`, `git diff --check` 통과.
- Node 24와 Chrome에서 `node modules/R/check.mjs` 통과. 샌드박스 기본 Chrome 기동 실패 후 승인된 로컬 실행에서 모든 페이지 요청을 모의 처리했다. 문항 형식·잘못된 조건·숨김 답변 초기화·집계·권한별 요청·내려받기·문의 표시·시험 오답과 재시도·수료 복원을 확인했다.
- 기준 소스의 요청 수와 모의 클라이언트의 변경 후 호출 수 비교 결과 회원 목록 2→1, 익명 폼 2→1, 작성자 폼 조회와 내려받기 4→3, 익명 Q&A 상세 3→2다. 동일한 300건의 폼 응답 JSON을 네 필드만 남겨 63,981→32,481바이트로 줄였다. 압축 전 예시이며 운영망 측정이 아니다.

### MAIN 검토 요청

- 운영 DB·마이그레이션 변경 없음. 격리된 Supabase에서 accepted_replies와 portal_letters의 일대일 관계 및 HEAD count, 작성자 외 집계 접근 차단을 확인한다. 모의 검사는 실제 RLS를 실행하지 않는다. 필요 시 변경 파일 단위로 되돌릴 수 있다.
- X와 공식 답변자 표시 및 신고 정책 합의가 필요하다. 회원 답변에는 운영자 권한을 부여하지 않는다. 평판은 채택 수만 지원한다. 지식 링크는 검색 방식이고 별도 용어 저장소 연결은 M과 협의한다. 시험 정답은 공개 글에 포함되며 수료는 기기 자가학습용이다. 공인 시험, 서버 수료증, 기기 간 동기화는 미구현이다.
- 기존 폼 중 새 문법에 맞지 않는 질문은 일반 문항으로 표시한다. 이전 자유 응답의 여러 줄은 집계가 불완전할 수 있다. 전체 통합 회귀 검사는 MAIN에서 진행한다. 스테이징·커밋·푸시·배포·운영 DB 변경·외부 발송 없음.

## ROUND2

`fork/R` · 기준 `8abaec8` · REVIEW. 1차 인계 이후 변경을 이어서 적용했다. 새 하위 담당은 `/root/forms2`, `/root/edu2`, `/root/support2`다. 네 번째 `review2` 생성은 동시 스레드 제한으로 거절돼 R이 평판·용어 구현과 통합 검토를 수행했다.

- OS-R-001 — `publish.ts`, `modules/R/knowledge.ts`, `modules/R/knowledge-test.mjs`. 질문·답변·전문가 소개의 [[용어]]를 중복 없이 최대 10개까지 내부 문서와 지식백과로 연결한다. 전문가와 답변자의 공개 채택 수와 질문 예시 5개를 펼칠 때만 조회한다. 같은 작성자 조회는 화면 단위로 공유하며 채택·회수·새로고침 때 무효화한다. 펼친 답변을 폴링으로 교체하지 않는다.
- OS-R-002 — `publish.ts`, `modules/R/forms.ts`, `modules/R/forms-test.mjs`. 여러 선행 보기의 AND 분기, 숨긴 응답 제외, 다중 선택 중복 제거, 줄바꿈과 질문 위장 방지, 작성자 집계에 연결했다. 예시는 `?1=예|?2=월|설명`이다. 기존 탭 구분이 없는 응답에서 다음 문항명과 화살표로 시작하는 줄은 복구가 모호하다. 최근 300건 한도 유지.
- OS-R-003 — `modules/R/education.ts`, `modules/R/education-test.mjs`에서 시험 입력 검증, 오답별 해설용 선택·정답 대조, 수료 일시 복원과 인쇄를 지원한다. 기기별 자가학습용이며 공식 인증서가 아니다. `forum.ts`, `modules/R/support.sql`, `modules/R/support-test.mjs`는 등록 시점 관리자 권한으로 검증한 운영진 답변을 표시한다. 컬럼이 없으면 공개 답변만 조회하고 이후 추가 실패 요청을 생략한다.
- 검증 — Node 24에서 `node --test modules/R/*-test.mjs` 12건 통과. `node_modules/.bin/tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts`와 `git diff --check` 통과. 모의 조회에서 채택 기록을 열기 전 0건, 동일 작성자 반복 조회 1건을 확인했다. 별도 동시 조회 3회도 로더 1회로 합쳐진다. 외부 GitHub 런타임 호출 없음.
- MAIN — `modules/R/check.mjs`의 기존 일반 Chrome 지정은 제거했고 headless Chromium 전용으로 변경했다. 이번 라운드에서는 브라우저를 실행하지 않았다. MAIN에서만 통합 DOM·인쇄·재로그인 시 응답 격리를 확인한다. `support.sql`은 미적용 초안이다. X와 격리 DB에서 기존 트리거 뒤 실행 순서, 권한 위조 거부, 신규 운영진 답변·일반 답변 구분 및 PostgREST 관계와 RLS를 검증한 후 MAIN이 적용한다. 기존 답변에는 운영진 표시를 소급하지 않는다. UI를 되돌리는 경우 추가 열을 그대로 두어도 된다. SQL을 되돌리려면 표시 데이터 보존 후 트리거·함수·열 순서로 정리한다.

## ROUND2-4

네 번째 독립 검토 ID는 `/root/r_round2four`다. 모의 클라이언트가 sender·limit 조건을 무시해도 기존 테스트가 타인 응답 표시를 감지하지 못하는 문제를 확인했다. 운영 RLS 우회가 확인된 것은 아니다.

`modules/R/forms.ts`와 `publish.ts`에서 폼 작성자가 아닌 사용자는 본인 응답 최신 1건만 표시하도록 추가 필터링했다. `modules/R/forms-test.mjs`에 미응답·본인·타인·작성자 검증을 추가했다. `modules/R/check.mjs`에 응답이 없는 참여자는 0건, 회원7은 본인 1건만 표시되는지 검증을 추가했다. Node 폼 테스트 5건, TypeScript 및 diff 검사 통과. 브라우저·외부 통신·DB·Git 변경 명령·배포는 실행하지 않았다. DOM 검증은 MAIN 담당이다.
