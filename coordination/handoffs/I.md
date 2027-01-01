# OS-I-001 · 검색어 연산자 및 역링크 충돌 수정

**REVIEW** · 기준 커밋 `8e9c152` · 담당 I

- `relevance.ts`는 역링크를 원문 제목에 우선 연결한다. 공백 제거, 소문자화 및 NFC 처리 뒤 여러 제목이 겹치면 임의의 문서를 고르지 않는다. 조사 확장도 모호한 어간은 제외한다.
- `search.ts`와 `relevance.ts`는 각 토큰에 조사 처리 결과를 붙인다. `문법은 +문법은`처럼 단어가 같아도 필수어, 제외어, 인용구와 필드 조건에는 일반어의 조사 처리가 전파되지 않는다.
- `scripts/relevance-test.mjs`에 제목 충돌과 입력 순서, 반복어·연산자, 본문 검색, 30개 토큰 상한 검사를 추가했다.

## 검증

수정 전 `가나`의 역링크 수가 기대값 1 대신 4로 집계됐다. 수정 후 `node scripts/relevance-test.mjs`와 `git diff --check`가 통과했다. 별도 의존성이 설치되지 않은 작업 공간이므로 MAIN은 AG 테스트, TypeScript 빌드와 브라우저 검사를 함께 실행한다. 운영 DB와 배포 환경은 변경하지 않았다.

## OS-I-002 · OS-I-003 · REVIEW

- 작업 경로 `~/OpenSpring-forks/I`, 브랜치 `fork/I`, 시작 SHA `8abaec8dd96c3f90262235418f82cfcfdbb526cc`. 작업 시작 시 pwd와 브랜치를 확인했다.
- 하위 검토자 ID `/root/review_i`가 기존 relevance 테스트 및 AG 5건을 독립 실행해 통과했다. 같은 제목·별칭의 점수 역전, 웹 색인 재조회 및 필요한 응답 필드 범위를 확인했다. 하위 수정은 없다.
- 변경 파일은 `search.ts`, 신규 `modules/I/ranking.ts`, `modules/I/requests.ts`, `modules/I/ranking-test.mjs`, 본 인계서다. DB·공통 파일·외부 발송·스테이징·커밋·배포 변경은 없다.
- 검색 관련도에서 원문 제목, 정규화 제목을 점수보다 앞세운다. 별칭 5,000개 역링크와 실제 제목 0개가 충돌하는 사례에서 기존 점수만 사용하면 별칭이 앞섰으나 수정 후 실제 제목이 먼저다. 역링크 가중치는 기존 최대 12점, 명시적 역링크순·날짜순·가나다순은 유지한다. 모호한 바로가기는 생략한다.
- 초성 및 두벌식 매핑, 8개 유의어군, 4~64자 단순 질의의 첫 글자가 같은 제목 오타 한 글자 비교를 추가 검증했다. 신규 확장은 일반 통합·제목 단일어에만 적용한다. 제외어·따옴표·필수어와 필드 검색에는 적용하지 않는다.
- 검색 경로에서 직접 GitHub API 호출은 발견되지 않았다. 빌드에 포함된 repositories.json을 제목별 Map으로 조회하고 제목 초성을 미리 계산한다. 외부 Crossref와 위키백과는 사용 필드만 요청한다. 공개 JSON의 동일 요청 진행 중 공유, 성공 시 탭 메모리 최대 12건·30초 재사용, 실패·저장금지 응답 제외, 수동 재시도와 웹 탭 첫 페이지 재검증을 적용했다. 회원 RPC는 대상에서 제외한다.
- 모의 요청에서 public/web-index.json 59,231바이트를 같은 주소로 3회 동시, 1회 연속 읽었다. 기존 4건 기준 236,924바이트에서 1건 59,231바이트로 75% 감소했다. 브라우저 HTTP 캐시·압축·실제 외부 응답의 절감량은 측정하지 않았다.
- 검증 통과 명령은 `node --check search.ts`, `node scripts/relevance-test.mjs`, `node scripts/quality-test.mjs` 5건, `node --test modules/I/ranking-test.mjs` 4건, `git diff --check`다. 새 테스트를 MAIN CI에 포함할 것을 권장한다.
- 한계점은 로컬 node_modules가 없어 실제 Hangul 조합·MiniSearch·브라우저·TS 타입 검증을 수행하지 못했다는 점이다. 한영 키 입력과 변환 결과를 분리해 검증했다. 외부 전송 금지에 따라 실제 API 지원 필드는 MAIN 확인이 필요하다. 회귀 시 위 변경만 제외한다.

## ROUND2

- REVIEW · fork/I · 기준 8abaec8. MAIN 1차 인계본의 search.ts와 작업 전 내용 일치 확인. 새 하위 ID /root/typos, /root/cache, /root/eval. 네 번째 integration 생성은 동시 한도로 거절돼 Fork I가 직접 통합했다.
- OS-I-001. search.ts에서 토큰별 정규화·필드·초성 조건을 문서 순회 전에 계산한다. modules/I/order.ts의 제목·별칭 색인은 충돌 시 원문을 우선하고 모호한 바로가기는 생략한다.
- OS-I-002. modules/I/ranking.ts와 search.ts에 첫 음절을 유지하는 세 음절 한글 인접 모음 오타 보정을 연결했다. modules/I/keyboard-test.mjs가 실제 hangul-js로 두벌식 조합 7건을 검증했다. 기존 유의어는 수동 그룹이고 모든 한국어 형태소를 지원하지 않는다.
- OS-I-003. modules/I/order.ts의 실제 정렬 비교기로 원문·정규화 제목 순위와 역링크·날짜 정렬을 분리했다. modules/I/order-test.mjs에서 역링크가 많은 별칭과 충돌하는 사례를 검사한다. 동점은 제목순이다.
- modules/I/requests.ts에 Age·Expires·max-age 처리, 12건 LRU, 캐시 교체 시 타이머 정리, 디코딩 후 1MiB 초과 저장 제외, 재시도 재검증을 적용했다. 담당 코드에 자동 GitHub API 호출은 없다. 기존 모의 전송량 테스트는 동일 조회 4회 236,924 → 59,231바이트다. 합성 문서 1만 건 마지막 제목 2천 회 조회 1회 측정에서 기존 선형 검색 343.8ms, 색인 구성 8.34ms와 조회 0.89ms였다. 전체 화면 속도나 실제 네트워크 측정치는 아니다.
- node --test modules/I/*test.mjs 14건, node scripts/relevance-test.mjs, node scripts/quality-test.mjs 5건, git diff --check 통과. 공유 의존성과 @types/qrcode를 임시 경로 설정한 search.ts 진입 tsc --noEmit 통과. 별도 설치·브라우저·DB·배포·Git 쓰기·외부 호출 없음.
- MAIN은 search.ts와 modules/I 전체를 함께 통합하고 위 단위 검사를 실행한다. 신규 라우팅·SQL·키는 없다. 실제 화면, 외부 API 필드와 브라우저 캐시 동작은 MAIN 검증 대상이다.

## ROUND2-4

- 신규 독립 검토자 `/root/round2_4`가 읽기 전용으로 공통 bulk.ts의 catalog 및 findTitles 호출·반환 형식을 대조했다. 통합 차단 요인은 발견되지 않았다.
- 검토자가 제기한 웹 탭 첫 페이지 재검증 조건은 search.ts의 문자열 경로 `./web-index.json`에서 실제 사용되므로 유지했다. 코드 변경 없이 `node --test modules/I/*test.mjs` 14건과 `git diff --check` 통과. MAIN은 기존 안내대로 신규 order.ts를 포함해 통합한다.
