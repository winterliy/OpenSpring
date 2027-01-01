# G · 크롤러


## OS-G-001 · OS-G-002 · OS-G-003 — REVIEW

- 작업 경로 `~/OpenSpring-forks/G`, 브랜치 `fork/G`, 기준 SHA `8abaec8dd96c3f90262235418f82cfcfdbb526cc`.
- 독립 검토자 ID `/root/greview`가 모의 시험으로 빈 색인 복원 시 과거 문서 잔존과 /learn-other 범위 이탈을 재현했다. 여러 robots 태그, 304 제외 지시, Retry-After 문제도 지적했다. 검토자는 파일을 변경하지 않았다.
- 수정 파일은 `scripts/crawl.mjs`, `coordination/handoffs/G.md`다. 신규 파일은 `modules/G/crawler.mjs`, `modules/G/exclusions.json`, `modules/G/crawler.test.mjs`, `modules/G/benchmark.mjs`다.
- 기존 GitHub 두 출처는 저장소에 포함된 정적 링크만 유지한다. 수집기와 복원 과정은 GitHub에 요청하지 않는다. 새 GitHub 페이지 추가나 최신화는 중지된다. 다른 서비스·배포 인프라의 GitHub 사용은 담당 범위 밖이다.
- 제외 요청은 exclusions.json의 HTTPS 문자열 배열로 관리한다. 끝이 /인 URL은 하위 경로까지 제외하고 나머지는 정확히 일치할 때 제외한다. 신규 수집과 --restore 모두 적용한다. robots 차단·다중 meta·X-Robots-Tag·삭제·권한 거부를 처리한다. 일시 오류는 다음 수집 때 재시도하고 429·503의 대기 시간을 저장한다.
- URL 조각과 상대 경로를 정규화하고 경계 밖 경로를 거른다. ETag·Last-Modified 재검증을 지원한다. 제목·주소·요약만 공개하고 허용된 main/article 본문은 문서당 1,200자까지 .index-cache/frontier.json의 cache[url].body에 담는다. 해당 파일은 빌드 캐시이므로 비밀을 저장하지 않는다. 출처별 stats에 요청 수·응답 본문 바이트·304·실패·본문 보관량·행 수를 기록한다.
- Node 24.21.0에서 npm ci --offline --ignore-scripts --no-audit --no-fund --logs-max=0 후 node --test modules/G/crawler.test.mjs 5개 통과. node modules/G/benchmark.mjs 통과. 기존 CLI와 같은 인메모리 모의 응답으로 각 출처에 10,000자 문서 한 개와 고정 ETag를 제공했다. 최초 요청은 24회 120,660바이트에서 20회 100,550바이트로, 재수집은 24회 120,660바이트에서 20회 220바이트로 감소했다. GitHub 요청은 4회에서 0회가 됐다. 복원은 0회다. 요청 횟수 차이는 두 출처의 정적 전환 효과이고 재수집 본문 감소는 304 효과를 포함한다. 실제 압축 전송량·헤더·요금은 측정하지 않았다.
- MAIN이 통합할 때 위 두 Node 명령을 별도 프로세스로 실행한다. benchmark는 해당 프로세스의 fetch와 fs를 모의 구현으로 바꾼다. DB 변경은 없다. 복구 시 기준 커밋의 수집기를 사용하고 기존 공개 JSON 형식과 호환되는 rows·queue를 유지한다.
- 실제 외부 수집·배포는 하지 않았다. 본문 검색 연결은 H와 협의가 필요하다. 대규모 전체 본문 색인, 다른 URL 간 동일 콘텐츠 판단, 운영 비용 환산 및 외부 서비스 이용 조건 검증은 남았다. robots 조회 장애 시 신규 수집을 중단하고 직전 공개 결과를 유지한다. 개인 정보가 포함된 페이지는 사전에 제외 목록으로 차단한다.

## ROUND2

- fork/G · OS-G-001~003 · REVIEW. 기존 1차 인계 내용은 보존하고 개인 경로는 축약했다.
- 하위 ID `/root/edge`는 예외 검증, `/root/duplicate`는 동일 문서 병합, `/root/cost`는 비용 산정과 단위 검사를 구현했다. 네 번째 생성은 동시 실행 상한으로 불가해 G가 직접 H 기준본의 publish 호출과 body 계약을 확인하고 연결했다.
- OS-G-001. modules/G/crawler.mjs에서 private·no-store 응답을 재검증 시에도 제거한다. modules/G/edge.test.mjs로 날짜 형태 Retry-After, 시간 초과, 크기 초과 및 제외 요청을 검증했다.
- OS-G-002. scripts/crawl.mjs와 modules/G/{crawler,dedupe,publish}.mjs에 수집·복원 공통 병합을 연결했다. 본문이 있는 동일 출처의 동일 HTML을 SHA-256으로 묶고 짧은 URL을 대표로 선택한다. 원본별 캐시는 재검증용으로 남긴다. 다른 HTML의 의미상 유사 문서까지 판정하지 않는다.
- OS-G-003. modules/G/cost.mjs로 출처별 통계 및 전체 전송량 추정치를 .index-cache/crawl-report.json에 기록한다. OPENSPRING_CRAWL_USD_PER_GIB는 미설정 시 0으로 계산하며 실제 청구액이 아니다. modules/G/public-body-scopes.json은 기본 빈 배열이다. MAIN이 재배포 허용을 확인한 HTTPS 경로를 배열에 추가하면 그 경로와 하위 경로에서 캐시 본문 최대 1,200자가 public/web-index.json의 body로 전달된다. H의 색인 빌드 전에 수집 또는 --restore를 실행한다. 기본 설정에서는 본문 필드를 공개하지 않는다. 기존 버전 캐시의 요약은 재수집 시까지 유지될 수 있다.
- 검증. modules/G/{cost,dedupe,publish}.test.mjs 및 기존 검사 포함 node --test modules/G/*.test.mjs 17개 통과. node modules/G/benchmark.mjs에서 최초 20회 100,550바이트, 재확인 20회 220바이트, 복원 0회, GitHub 0회로 1차 최적화 수치 유지. git diff --check 통과. 외부 수집·브라우저·실제 과금·배포·운영 DB 검증은 수행하지 않았다. MAIN은 scripts/crawl.mjs와 modules/G 전체를 함께 통합한다.

## ROUND2-4

네 번째 독립 검토자 ID `/root/gfourth`가 쿼리 또는 프래그먼트가 포함된 허용 주소가 하위 경로 전체의 본문 공개로 확대되는 오류를 오프라인 Node에서 재현했다. G가 `modules/G/publish.mjs`에서 정규화된 HTTPS 경로만 인정하도록 수정했다. 기본 빈 목록은 그대로 유지된다. `modules/G/publish.test.mjs`에 쿼리·프래그먼트·상위 경로·인증정보·잘못된 입력 차단 검사를 추가했다. `node --test modules/G/*.test.mjs` 18건과 `git diff --check` 통과. 브라우저·외부 통신·Git 변경·DB·배포 작업 없음.
