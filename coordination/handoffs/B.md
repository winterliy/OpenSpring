# B · 문서 이력


## OS-B-001 · OS-B-002 · OS-B-003 검토 요청

- 경로 `~/OpenSpring-forks/B`, 브랜치 `fork/B`, 시작 기준 `8abaec8`. 하위 ID `/root/check`가 독립적으로 `modules/B/check.mjs`를 작성하고 1,000개 패치와 병합 불변식을 확인했다. 하위가 대형 삽입 스택 오류도 재현했다. 의존성 설치 전 하위가 MAIN의 diff를 읽어 검사했다는 보고가 있어 B에서 npm 오프라인 설치 후 전부 다시 검사했다.
- `merge-core.ts`, `merge.ts`에서 동일 판 비교를 단축하고 대형 배열 전개와 문자열 직렬화를 제거했다. 수정 전 15만 줄 삽입의 Maximum call stack size exceeded를 재현했고 수정 후 동일·충돌 사례가 통과했다.
- `modules/B/save-test.mjs`는 saveEdits를 모의 판 저장소로 검증한다. 기준 판 일치 시 먼저 예상 판 번호와 패치만 보낸다. 서로 다른 줄은 재병합하고 같은 줄은 해결 또는 취소하며 권한 오류는 재시도하지 않는다. 기존 cloud.ts 기준 매 저장 직전 조회 1건에서 0건, 예시 원문 JSON 응답 30,032바이트에서 0바이트, 패치 35바이트 유지. 실제 HTTP 측정은 아니다.
- `reading.ts`는 이미 받은 역링크를 한 번 분류하고 넘겨주기 제목에서 이전 판으로 직접 연결한다. 추가 사전 조회가 없다. 담당 경로에 GitHub 런타임 요청은 없다.
- B에서 node scripts/merge-test.mjs, node modules/B/check.mjs, node modules/B/save-test.mjs, node_modules/.bin/tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts, git diff --check 통과.
- MAIN 연결 요청. cloud.ts publishing에서 기존 문서 저장 루프를 merge-core.ts의 saveEdits로 연결한다. 기준 원문과 일치하는 판 번호만 사용하고 latest는 wiki_current의 최신 판을 반환한다. valid는 편집기·제목·본문을 재확인한다. write는 publish_changes의 STALE_REVISION 및 판 충돌만 stale로 변환하고 나머지는 오류로 처리한다. 연결 전 운영 전송량 개선은 없다.
- B-002 이동·삭제·복원 DB와 실제 브라우저 동작 미검증. B-003은 C의 studio-tools.ts가 초안만 생성한다. MAIN·C·X에서 원본과 대상의 기대 판, 제목 선점 및 권한을 원자적으로 확인하고 두 이력에 출처를 남기는 DB 작업이 필요하다. 이번 변경으로 다중 문서 저장을 보장하지 않는다. DB 변경·커밋·푸시·배포 없음.

## ROUND2

기준 8abaec8 · fork/B · REVIEW. 기존 결과를 유지했다. 새 하위 /root/atomic은 SQL 초안, /root/history는 이력 그래프와 검사, /root/tests는 경쟁 저장 검사를 맡았다. 네 번째 /root/adapter 생성은 동시 한도로 실패해 B가 직접 어댑터와 화면 연결을 구현하고 SQL 입력을 선택 범위로 변경했다.

- OS-B-001 · modules/B/publish.ts의 publishRevision(client,title,{revision,source},mine,summary,valid)을 cloud.ts의 기존 문서 저장 루프에서 호출하도록 MAIN에 요청한다. saved만 성공 처리하고 unchanged·cancelled·stale은 초안을 유지한다. 예외는 기존 오류 표시로 전달한다. modules/B/race-test.mjs에서 3회 쓰기·2회 재조회 상한, 동시 저장·취소·오류를 검증했다. 평시 원문 조회 1→0은 모의 저장 결과이며 실제 cloud.ts 연결 전이다.
- OS-B-002 · reading.ts에서 modules/B/history.ts를 연결했다. 별칭과 여러 단계 넘겨주기를 역추적해 이전 제목별 역사 링크를 생성한다. 기존 posts를 재사용하며 추가 요청은 없다. modules/B/history-test.mjs에서 이동·삭제·복원 스냅샷, 순환, 12,000단계 체인을 확인했다. 삭제와 누락의 구분은 page_state를 별도로 제공할 때 지원한다.
- OS-B-003 · reading.ts에서 VITE_WIKI_PAIR=true일 때 modules/B/pair.ts를 지연 로드한다. 기본은 비활성이고 기존 Writer 초안 흐름을 유지한다. 현재 원문·대상 판을 한 번의 묶음 조회로 비교한 뒤 modules/B/atomic.sql의 publish_pair로 제목·판·선택 범위만 보낸다. SQL에서 본문을 재구성하므로 큰 원문을 재전송하지 않는다. 분리는 원문 링크와 새 문서를 함께 저장하고 병합은 원본을 유지하며 대상 이력에 출처를 기록한다.
- MAIN은 적용 전 security definer 권한, 기존 판 잠금·차단·이메일 확인·5초 제한, 두 번째 삽입 실패 시 전체 롤백 및 동시 제목 선점을 격리 DB에서 확인해야 한다. 분리를 1회 편집으로 처리하기 위해 잠근 편집자 행의 직전 시각을 두 삽입 사이에 복원한다. 승인된 마이그레이션 후에만 빌드 변수를 켠다. 별도 운영 DB 변경은 하지 않았다.
- 로컬 node scripts/merge-test.mjs 및 modules/B 아래 mjs 네 파일 전부, tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts modules/B/*.ts, git diff --check 통과. 실제 브라우저·DB·운영 저장 미검증. 자동 GitHub 호출 없음. Git 변경·배포 없음.

## ROUND2-4

네 번째 독립 검토자 `/root/review4`가 읽기 전용으로 OS-B-003을 점검했다. 기존 UI는 넘겨주기로 시작하는 대상 본문을 차단했으나 RPC는 원본만 검사해 직접 호출 시 병합 내용이 숨겨질 수 있었다. `modules/B/atomic.sql`에서 병합·분리 결과 본문을 첫 삽입 전에 검사하고 넘겨주기면 INVALID_PAIR로 거부하도록 수정했다. 검사 위치 정적 확인 및 Node에서 동일한 본문 추출·판별 사례 5개 통과. SQL 초안은 미적용이며 DB 동작과 브라우저 검증은 MAIN에 남긴다.
