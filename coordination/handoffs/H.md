# H · 색인


## OS-H-001 · OS-H-002 · OS-H-003 인계 요청

- REVIEW · ~/OpenSpring-forks/H · fork/H · 시작 8abaec8 (MAIN의 동기화 기록)
- 하위 에이전트 /root/h_verify가 독립적으로 modules/H/bench.mjs를 작성하고 변경 전후 5회씩 측정했다. 스테이징·커밋·푸시·배포·운영 DB 변경·외부 전송은 하지 않았다.
- bulk.ts는 같은 출처의 상대 경로만 사용한다. 진행 중 요청을 공유하고 최근 8개 분할 파일을 캐시한다. 색인과 파일 내부를 이진 탐색하고 완전히 일치하는 앞쪽 블록은 건너뛴다. 404 이후에는 목록을 다시 읽는다. 기존 catalog() 제목 건수 계산은 유지한다.
- scripts/index-web.mjs 및 modules/H/snapshot.mjs는 검증된 제목 목록과 별개로 본문 단어별 문서 색인을 만든다. 중복 URL 및 동일 문서의 반복 단어를 제외하며 출처별 문서 수를 sourceCounts()와 빌드 표에 제공한다. 동일 파일은 다시 쓰지 않고 새 분할 파일을 준비한 뒤 목록을 마지막에 원자적으로 교체한다. 이전 파일은 자동 정리하지 않는다.
- modules/H/snapshot-test.mjs와 modules/H/bench.mjs도 함께 통합한다. 기존 search.ts의 bulkNames 순회로 본문 결과가 연결된다.

### 검증

- Node 24에서 node modules/H/bench.mjs 실행. 변경 전에는 같은 파일을 기존 bulk.ts와 함께 --baseline 옵션으로 실행했다. 100만 행 가상 데이터, 4,096행 블록, 모의 지연 5ms 조건에서 11회 → 4회, 압축 전 893,933 → 239,988바이트로 감소했다. 하위 측정 반복 조회 중앙값은 27.88 → 0.71ms, 첫 동시 조회는 70.48 → 98.21ms였다. 초기 속도 개선은 확인되지 않았다. 마지막 재측정 5회 모두 4회 요청과 동일 전송량을 유지했고 503 재시도, 마지막 페이지와 경계 검사를 통과했다.
- node modules/H/snapshot-test.mjs 통과. 중복·제외·본문 교집합·페이지 이동, 변경 없는 파일 재사용, 교체 시 rename 실패를 강제한 뒤 직전 목록 및 검색 결과 보존을 검증했다.
- node scripts/quality-test.mjs 5건, node --check scripts/index-web.mjs, git diff --check 통과.

### 연동 및 한계

- H 기준 public/web-index.json에는 출처 7곳의 제목 250건과 본문 0건이 있다. 요약은 본문으로 세지 않는다. G와 MAIN은 공개 수집이 허용된 텍스트를 body 필드로 연계하고 실제 수집 후 출처별 건수를 재확인해야 한다. 본문은 단어 단위 AND 검색이다. 별도 프로그램의 GitHub 링크나 직접 조회는 H 수정 범위 밖이다.
- 원자적 교체는 동일 파일 시스템과 기존 판이 있는 경우에 적용된다. 새 CI 환경은 전체 빌드 실패 시 배포를 중지해야 한다. 실제 외부 덤프 다운로드, 전체 빌드와 운영 지연은 시험하지 않았다. MAIN에서 기존 통합 검사와 두 신규 Node 검사를 실행한다. DB 변경 없음. 복구 시 기존 스크립트와 bulk.ts를 함께 복원해 재빌드한다.

## ROUND2

REVIEW · ~/OpenSpring-forks/H · fork/H · 1차 변경 유지. 하위 /root/g_input은 G 연동, /root/boundary는 본문 경계, /root/cache는 캐시 예외를 구현·검증했다. 네 번째 생성은 동시 실행 한도에 걸려 H가 복구 구현 및 통합 검토를 직접 맡았다.

- OS-H-001 · scripts/index-web.mjs와 modules/H/input.mjs가 공개 목록과 G의 .index-cache/frontier.json을 대조한다. 동일 출처·URL·제목·요약과 공개 조건을 확인한 본문만 결합한다. 캐시가 없으면 공개 목록으로 동작한다. bulk.ts에서 다중 단어 검색 중 교집합만 유지한다. H의 자동 GitHub 요청은 없다.
- OS-H-002 · modules/H/snapshot.mjs가 기존 판의 파일명 해시·경계·건수를 검증해 .index-cache/previous.json에 목록을 보관한다. 교체 실패 시 이전 판이 그대로 남는다. 이전 파일이 남은 동일 작업 공간에서만 운영자가 제외 정책을 확인하고 node scripts/index-web.mjs --restore-previous 로 명시적 복구가 가능하다. 손상된 판은 복구를 거부한다.
- OS-H-003 · modules/H/body-test.mjs에서 8,200문서·12,300항목의 경계와 AND 페이지를 검증했다. 목록 1회와 분할 파일 4회로 완료했다. modules/H/cache-test.mjs에서 404 목록 교체와 동시 조회·LRU 퇴출을 검증했다. 기존 bench.mjs 가상 100만 행 재검사 결과 4회 239,988바이트로 1차 개선을 유지했다. 지연은 환경별 편차가 있다.
- modules/H/snapshot-test.mjs에서 G 모의 캐시 결합, 캐시 부재, 목록 교체 실패와 손상 복구 거부 및 정상 복구를 검증했다. 각 테스트와 bench.mjs의 Node 독립 실행, scripts/quality-test.mjs 5건, bulk.ts 단독 tsc, scripts/index-web.mjs 구문 검사, git diff --check 통과.
- MAIN은 1차 포함 bulk.ts, scripts/index-web.mjs, modules/H/ 전체와 이 인계서를 통합한다. G 수집 또는 복원 뒤 빌드한다. 1차 통합본 search.ts의 bulkNames 순회로 연결된다. 실제 H 로컬 자료는 7개 출처 250건, 본문 0건으로 운영 수집 건수·외부 덤프 빌드·브라우저 성능은 미검증이다. 이전 파일이 없는 깨끗한 CI에서는 실패 시 배포 중지가 필요하다. DB 변경 없음. 브라우저·Git 변경·외부 발송·배포 없음.

## ROUND2-4

- 네 번째 독립 읽기 전용 리뷰 /root/round2_4가 이전 판 전용 조각 손상 시 정상 새 판 게시도 차단되는 오류를 발견했다.
- H에서 modules/H/snapshot-test.mjs로 수정 전 Damaged shard 실패를 재현했다. modules/H/snapshot.mjs에서 현재 판 검증 실패 시 기존 백업을 유지하고 새 판 검증 성공 시에만 원자 교체하도록 수정했다.
- node modules/H/snapshot-test.mjs 통과. 새 판도 손상되면 게시 거부, 정상 새 판은 교체 성공, 기존 백업 보존을 확인했다. git diff --check 통과. MAIN은 위 두 파일의 최신본을 반영한다.
