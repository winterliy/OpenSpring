# OS-AG-001 · 검색 품질 회귀 검사

**REVIEW** · 기준 커밋 `8e9c152` · 담당 AG

## 변경과 검증

- `scripts/quality-test.mjs`에서 실제 `relevance.ts`와 `bulk.ts`를 호출한다. 외부 서버와 DB는 사용하지 않는다.
- `node scripts/quality-test.mjs`를 Node 24.21.0에서 실행해 5개 검사를 통과했다.
- 한국어 조사와 NFC/NFD, 공백·대소문자, 등록 제목 우선, 모호한 별칭 및 짧은 어간 제외를 확인했다.
- 역링크는 원본 문서별로 한 번만 세고 자기 참조와 미등록 링크를 제외한다. 입력 순서 변경, 한 출처의 반복 링크, 모의 웹 색인 파일 경계에서의 페이지 이동도 검증했다.
- MAIN에서 위 명령을 독립 프로세스로 CI에 추가할 수 있다. 현재 검사는 완성된 검색 결과 화면의 정렬, 연산자 토큰 처리, 실제 웹 색인 품질이나 지연 시간을 측정하지 않는다.

## 후속 처리

1. I와 협의할 제목 충돌 문제를 재현했다. `relevance.ts`에서 `가 나`, `가나`, `참조` 세 문서 중 마지막 문서가 `가나`를 가리키면 입력을 역순으로 바꿀 때 역링크가 `가 나`로 옮겨 간다. 원문 제목을 우선 일치시키고 정규화 결과가 모호하면 집계에서 제외한 뒤 회귀 사례를 추가한다.
2. `search.ts`의 조사 처리 결과가 토큰 원문만으로 공유된다. 예를 들어 `문법은 +문법은`에서 필수어까지 조사 확장이 적용될 수 있다. I에서 조사 처리를 토큰별로 분리하고 인용·제외어도 브라우저로 검증한다.
3. G·H와 함께 본문 색인이 준비되면 공개 문서 질의별 기대 순위와 중복률을 벤치마크에 추가한다. 이 검사만으로 스팸 대응 완료를 선언하지 않는다.

## OS-AG-002 · REVIEW

- 작업 공간 `~/OpenSpring-forks/AG` · `fork/AG` · 시작 SHA `8abaec8dd96c3f90262235418f82cfcfdbb526cc`.
- 독립 검토자 `/root/review_ag`는 기존 테스트 5건을 통과하고 모의 조회 중복 8회·449B와 고유 파일 3개·202B를 확인했다. AG의 GitHub 런타임 의존은 없었다. 읽기 전용으로 작업했다.
- `modules/AG/rank.ts`는 일치 문서 정렬 후 페이지 분할 전에 적용할 후보 함수 `refineWebHits`를 제공한다. 추적 인자만 다른 URL은 합치고 해시 경로와 의미 있는 질의는 보존한다. 검색 단어가 제목에 4회 이상 등장하며 절반 이상을 차지하면 뒤로 내린다. 정상 제목이 있는 중복은 정상 제목을 우선한다.
- `modules/AG/metrics.mjs`, `modules/AG/quality.test.mjs`, `scripts/quality-test.mjs`로 고정 질의 문법과 OpenSpring의 상위 3개를 비교했다. 두 사례 모두 스팸·중복 점유율은 각각 1/3에서 0, 정확률·재현율은 1/3에서 1, 첫 관련 문서 역순위는 0.5에서 1, nDCG는 0.4702에서 1로 변했다. 미평가 문서는 오류, 빈 목록은 0으로 처리한다.
- `modules/AG/shards.mjs`는 색인 버전별 제한 캐시 실험용이다. 동시 요청 병합, 오류 재시도와 오래된 항목 제거를 검사했다. 동일한 모의 질의 4회에서 조회가 8회에서 3회로, 응답 본문 합계는 449B에서 202B로 감소했다. 네트워크와 GitHub 호출은 0건이다.
- Node 24.21.0에서 `node scripts/quality-test.mjs` 9건 및 `git diff --check` 통과. 스테이징·커밋·배포·운영 DB 변경 없음.
- MAIN과 I에 search.ts 웹 색인의 정렬과 slice 사이에서 후보 적용 여부 검토를 요청한다. H는 bulk.ts에서 색인 무효화와 메모리 상한을 포함해 캐시 적용 여부를 판단한다. 현재 AG 경로에서만 검증했으며 배포 사이트의 전송량이나 순위 개선을 의미하지 않는다. 합성 질의 2개이므로 실제 오탐률과 광범위한 품질 개선은 미확인이다.

## ROUND2

- fork/AG · 기존 8abaec8 기준 유지 · REVIEW. 동시 한도로 4번째 생성이 거절돼 통합은 AG가 직접 수행했다. 하위 /root/rank2는 순위, /root/metrics2는 지표와 예외, /root/shards2는 캐시·실패 검사를 맡았다.
- OS-AG-001 · scripts/quality-test.mjs에 전체 단위 검사를 연결했다. modules/AG/shards.mjs와 shards.test.mjs에서 진행 중 요청 병합·실패 후 재시도·완료 캐시 8MiB 제한·세대 교체를 검증했다. 모의 색인 4질의가 AG 기준 8회 449B에서 3회 202B로 감소했다. H의 1차 통합본에서는 이미 3회 202B다. 이 캐시는 비교용이며 운영 캐시에 중복 적용하지 않는다.
- OS-AG-002 · modules/AG/rank.ts는 연속 반복어와 추적 인자 표기 차이를 처리한다. metrics.mjs와 metrics.test.mjs는 등급 검증과 빈도 집계를 구현한다. quality.test.mjs와 page.test.mjs에서 합성 2질의 nDCG@3이 0.4702에서 1로, 고정 문서 표본 5질의는 각 1로 확인됐다. modules/AG/page.ts는 제목 일치 우선, 중복 제거 후 페이지 분할과 마지막 질의 재사용을 구현했다. 동일 배열 두 페이지 검사에서 전체 순회를 2회에서 1회로 줄였다.
- Node 24의 node scripts/quality-test.mjs 18/18 통과. 같은 검사에서 bulk.ts와 relevance.ts만 1차 통합본으로 대체해 18/18 통과. git diff --check 통과. 브라우저·GitHub·DB·외부 호출 없음.
- MAIN/I 연동 요청. search.ts에서 modules/AG/page.ts의 webPage를 가져오고 OpenSpring 웹 렌더러의 필터·정렬·slice 부분을 webPage(items, q, start, per + 1)로 대체해 기존 map과 join을 유지한다. 캐시 재사용에는 같은 불변 배열이 필요하며 색인 갱신 시 새 배열을 전달한다. 화면 연결은 소유권상 미적용이다. 실사용 전송량·오탐률·운영 순위는 미검증이다.

## ROUND2-4

- 독립 검토자 `/root/ag_round2_fourth`가 읽기 전용으로 로컬 색인 3개 질의의 페이지 순서 일치와 기본 타입 검사 TS5097 오류를 확인했다.
- AG가 오류를 재현하고 modules/AG/page.ts의 명시적 .ts 가져오기를 제거했다. 구현은 rank.mjs, 타입은 rank.d.mts로 분리하고 rank.ts는 기존 호출 경로를 보존한다. MAIN은 새 파일 2개를 함께 통합한다.
- 추가 플래그 없이 tsc --noEmit --skipLibCheck --target esnext --moduleResolution bundler modules/AG/*.ts 통과. node scripts/quality-test.mjs 18/18 통과. 브라우저·외부통신·Git 변경·DB·배포 없음.
