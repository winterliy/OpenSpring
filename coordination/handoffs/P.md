# P · 카페·블로그


## OS-P-001 · OS-P-002 · OS-P-003 · REVIEW

- 경로 `~/OpenSpring-forks/P`, 브랜치 `fork/P`, 기준 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`.
- 하위 에이전트 `/root/review_p`가 기존 공개 범위, 가입·삭제 권한과 조회 비용을 독립 점검했다. `modules/P/review.test.mjs` 4건 통과. 원래 SQL 정책을 검사하는 기준 테스트이며 운영 권한 검사가 아니다.
- `spaces.ts`, `spaces.css`, `modules/P/panel.ts`에 승인제 전환·신청/철회·승인/거절·운영진 지정과 해제, 서로 이웃 표시·스킨 4종·발행 예약/조회/취소를 추가했다. 기존 DB에서는 기존 가입·구독 UI를 유지한다. `community.ts`는 동시에 진행되는 변경 기록 요청만 공유한다. P 영역에 GitHub API 런타임 호출이 없음을 확인했다. 변경 기록은 cloud.ts의 Supabase 경로를 유지한다.
- `modules/P/community.sql`은 MAIN 검토용 SQL 초안이다. X와 권한 모델을 협의한 후 기존 마이그레이션 뒤에 한 트랜잭션으로 반영하고 PostgREST 스키마를 갱신해야 승인·운영진·스킨·예약·미리보기가 활성화된다. 운영 DB에는 적용하지 않았다. 가입 신청은 비공개로 분리하고 승인제 공간의 직접 가입을 제한한다. 운영진은 심사만, 소유자는 등급과 정책 변경도 가능하다. 예약 공개는 서버 시각과 RLS로 처리한다. 공개 글 직접 DELETE 권한은 부여하지 않는다. 예약 중인 본인 글만 취소할 수 있다.
- 별도 운영 작업 없이 즉시 가입과 구독 변경 후 전체 목록 재조회가 제거된다. 390px 모의 Chrome에서 로그인 상세 4→3회, 즉시 가입 5→2회, 구독 5→1회. 전체 가입 내역 대신 본인 관계만 공간 쿼리에 포함한다. 한글 6,000자 글 20개의 모의 비압축 JSON 중 space_id와 body는 361,241→13,241바이트다. SQL 적용 후 새 글에만 200자 발췌를 사용한다. 실제 네트워크 압축량은 미측정이다.
- 재현 명령은 의존성 준비 후 `node --test modules/P/review.test.mjs`, `node modules/P/browser.test.mjs`, PostgreSQL 도구가 있는 환경에서 `python3 modules/P/db-test.py`다. `modules/P/db-test.sql`은 전용 임시 클러스터에서만 실행한다. TypeScript 검사와 기존·신규 모의 API Chrome 테스트가 통과했다. 로컬 PostgreSQL은 실제 기존 게시판·공간 SQL과 모의 인증 함수를 사용해 직접 가입·자기 승인·대기자 글쓰기·일반 삭제·타인 예약 취소·예약 답글·차단된 운영진 접근을 거부하고 승인·승급·상호 구독·예약 숨김·발췌·취소를 확인했다. 임시 DB와 테스트 복사본은 정리했다.
- 한계는 실제 Supabase 인증·PostgREST와 전체 마이그레이션 조합, 실시간 발행 경계, 동시 요청 경합, 대규모 심사 목록 및 통합 검색 노출 검증이다. 공간은 공개 열람을 유지하며 비공개 게시판은 추가하지 않았다. 기존 forum.ts는 작성일 기준 최신 100건이므로 오래전에 예약한 글은 발행 후에도 방 목록에서 뒤로 밀릴 수 있다. MAIN/R에서 게시 시각 기반 정렬을 연결해야 한다. 예약 목록은 가까운 100건이다. 승인제 해제는 확인 후 대기 신청을 취소한다.
- 복구 시 MAIN이 프런트 변경부터 되돌리고 예약 글을 먼저 보존·격리해야 한다. 미발행 글이 있는 동안 공개 제한 정책을 제거하지 않는다. 기존 멤버십과 운영진·신청 내역을 보존한 뒤 SQL 철회를 검토한다. 스테이징·커밋·푸시·배포·외부 발송 없음.

## ROUND2

- fork/P · 기준 8abaec8 · REVIEW. 하위 작업자 4명은 /root/roster (목록 UI), /root/sqlp (서버 처리), /root/testp (SQL 회귀 사례), /root/checkp2 (독립 검토)다. 첫 네 번째 요청은 동시 실행 한도에 걸려 슬롯 확보 후 배정했다.
- OS-P-001 · modules/P/community.sql, modules/P/panel.ts. 운영진·가입 심사 목록을 50건 단위로 나눴다. 가입 승인 설정 변경과 가입 요청 간 경합을 잠금으로 처리한다. 필명이 없는 기존 회원과 첫 가입자의 필명을 생성하고 차단된 회원의 가입과 승급을 제한한다.
- OS-P-002 · 같은 SQL과 패널, spaces.ts. 예약 목록의 100건 제한을 없애고 한 번에 51행을 받아 다음 페이지 유무를 판단한다. 빈 페이지 복귀, 오류와 세션 변경 처리, 실제 발행 시각 기준 조회용 space_topics와 인덱스를 추가했다. 자동 GitHub 호출은 없다.
- OS-P-003 · modules/P/db-test.sql, modules/P/review.test.mjs, modules/P/browser.test.mjs. 철회, 차단 회원, 첫 필명, 52건 경계, 공개 전 숨김과 발행순, 소유자·익명 직접 삭제 거부 사례를 추가했다. MAIN 전용 브라우저 테스트는 시스템 Chrome 지정 없이 Playwright Chromium headless로 설정했다.
- 검증한 항목은 Node 정적·모형 검사 5/5, 패널 TypeScript, 브라우저 검사 파일 구문, git diff --check다. 이번 턴 DB와 브라우저는 실행하지 않았다. 신규 SQL은 적용 전 초안이며 실제 권한·경합과 통합 UI 검증이 남았다.
- MAIN/R 연동 요청. 기존 SQL 대신 갱신된 modules/P/community.sql 전체를 한 번만 검토·적용한다. forum.ts의 community 네 번째 인자 타입에 topicsSource?: "space_topics" | "wiki_posts"를 추가하고 목록 SELECT에만 .from(room?.topicsSource ?? "wiki_posts")를 사용한다. spaces.ts가 전달하는 roomOptions의 topicsSource를 필요시 리터럴 타입으로 좁힌다. 글 등록·상세·답글은 wiki_posts 그대로 둔다. 연결 전에는 방 목록이 계속 작성일 기준이며 전체 새 글 목록은 이미 발행순이다. DB·Git 변경 및 배포는 수행하지 않았다.
