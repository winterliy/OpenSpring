# J · 외부 검색


## Fork J · REVIEW · OS-J-001~004

- 경로 `~/OpenSpring-forks/J`, 브랜치 `fork/J`, 기준 `8abaec8dd96c3f90262235418f82cfcfdbb526cc`.
- 하위 에이전트 `/root/j_review`가 원본 UI를 Node 24 모의 DOM으로 독립 실행했다. 동일 검색 2회에 요청 2건, 모의 JSON 7,888바이트였다. 키 누락 안내 부재, URL 재검색 시 출처 소실, 영상 중복을 확인하고 파일 변경 없이 종료했다.
- OS-J-001 · `youtube.ts`, `modules/J/video-search.ts`에서 직접 링크와 문서 영상의 출처·캡션을 보존하고 키 없는 경우 검색 링크와 안내를 함께 표시한다. YouTube는 명시적 클릭에만 요청한다. J 코드에 GitHub API·저장소 런타임 호출은 없었다. 새 외부 의존성도 없다.
- OS-J-002 · 90초간 최대 24개 페이지를 메모리에서 재사용한다. 검색어·키·토큰별 진행 중 요청을 합치고 실패를 즉시 제거한다. 이전 화면은 사용했던 페이지 토큰을 재사용한다. ID·제목·페이지 토큰만 요청하고 현재 문서 카드와 중복을 제외한다. 10건 모의 응답을 같은 조건으로 2회 조회하면 요청 1건, 모의 JSON 774바이트다. 압축·헤더·실제 API 전송량은 측정하지 않았다.
- OS-J-003 · 네이버 인증과 Google 검색엔진 설정은 BLOCKED다. 인증 정보나 서버 변경 없이 기존 외부 링크를 유지한다.
- OS-J-004 · `modules/J/public-results.ts`는 Crossref 필드 축소, DOI·세계은행 연도 중복 제거, 진행 중 요청 공유 및 실패 후 재시도를 지원한다. 아직 공통 화면에 연결하지 않았다. MAIN과 I는 search.ts의 두 출처에 한해 기존 load의 함수 인자 형태로 `() => publicResults(path)`를 연결한다. 중복 제거로 다음 페이지 표시가 사라지지 않게 원본 응답 길이로 다음 페이지 유무를 먼저 계산할 것. 뉴스·이미지 결과는 별도 작업이다.
- `modules/J/video-test.mjs` · Node 24.21.0에서 `node --test modules/J/video-test.mjs` 5건 통과. 출처 복원, 무키 안내·바로가기, 중복·동시 요청, 이전·다음 토큰, 캐시 만료, 실패 재시도 및 출처별 격리를 검사했다. `git diff --check` 통과. API 키와 실제 외부 호출 없이 검증했으며 현 작업 공간에 node_modules가 없어 전체 빌드·브라우저 검사는 MAIN 통합 시 필요하다.
- DB 변경·스테이징·커밋·푸시·배포 없음. 변경 경로는 위 4개 파일과 `coordination/handoffs/J.md`다.

## ROUND2

기준 `8abaec8`, `fork/J`, 상태 REVIEW. 새 하위 ID는 `/root/naver`(인증·호출 한도), `/root/google`(검색 위젯), `/root/sources`(뉴스·이미지)다. 네 번째 생성은 동시 한도로 실패해 통합과 추가 검사를 J가 직접 수행했다. 이전 작업을 유지했다.

- OS-J-001 · youtube.ts와 modules/J/video-search.ts에서 문서 영상, 직접 주소, 원문 링크와 키 미설정 안내를 유지했다.
- OS-J-002 · modules/J/video-test.mjs와 extra-test.mjs에서 페이지 토큰, 동시 요청, 만료, 24개 제한, 키별 분리를 확인했다. 모의 JSON 기준 동일 검색 2회가 2건 7,888바이트에서 1건 774바이트로 줄었다. 실제 API 키와 실측은 BLOCKED다.
- OS-J-003 · modules/J/google.ts와 google-test.mjs는 엔진 ID 미설정 시 링크, 설정 시 명시적 클릭 후 격리 프레임을 제공한다. modules/J/naver.sql과 naver-edge.ts는 인증된 회원별 한국 시간 하루 30회 제한 초안이다. 상류 실패도 차감된다. 적용 전 SQL과 Edge 환경을 MAIN이 검토한다. 비활성화할 때 프런트 설정부터 끄고 함수 경로와 RPC 권한을 회수한다.
- OS-J-004 · modules/J/discovery.ts, discovery-test.mjs, providers.ts, entry.ts는 한국어 위키뉴스·Commons 이미지의 페이지 이동, 중복 제거, 출처별 재시도와 명시적 요청을 지원한다. modules/J/public-results.ts는 논문 DOI·세계은행 연도 중복 제거와 원본 길이 기반 다음 페이지 판정을 지원한다. 자동 GitHub 호출 없음.

### MAIN 연결 요청

1. I 소유 search.ts의 external에서 외부 조회 제한 및 민감 질의 검사 후 `mount(section,q)`를 modules/J/entry.ts에서 가져와 호출한다. 기존 Google·네이버 일반 링크는 패널과 중복되지 않게 정리하고 학술·통계 링크를 유지한다. 다른 담당 파일은 수정하지 않았다.
2. 기존 readPublic 캐시와 재시도를 유지한다. load 안에서 문자열 경로에만 `normalizeResults(path, await readPublic(path, refresh || (onlyWeb && page === 1)), per, more)`를 modules/J/public-results.ts에서 가져와 render에 넘긴다. 별도의 publicResults를 중복 호출하지 않는다.
3. 공개 빌드 변수 VITE_GOOGLE_CSE_ID와 VITE_NAVER_SEARCH_READY를 필요할 때만 연결한다. 네이버는 SQL 검토·적용과 naver-search 함수 JWT 검증, 서버 전용 NAVER_CLIENT_ID·NAVER_CLIENT_SECRET·OPENSPRING_ORIGIN 설정 후에만 true로 켠다. 미설정 시 링크를 제공한다.
4. Node 24에서 `node --test modules/J/*test.mjs` 14건 통과. 공용 로컬 의존성에 경로를 매핑한 TypeScript noEmit 검사와 git diff --check 통과. 브라우저·실제 API·운영 DB·배포는 실행하지 않았다. 실제 CORS, Google 프레임, 네이버 인증·쿼터, YouTube 페이지 토큰은 MAIN 검증이 남았다.

### ROUND2-4 · /root/round2_4

새 네 번째 하위 에이전트가 읽기 전용으로 기준본을 확인했다. I 소유 search.ts에 J 호출이 없어 MAIN 연결이 필요하다. 기준본 679~685행의 민감 질의 차단 직후 mount(section,q)를 호출하고 702행의 readPublic 반환값에 normalizeResults(path,값,per,more)를 적용한다. requests.ts의 기존 캐시를 활용하고 publicResults를 추가 호출하지 않는다.

J에서 modules/J/naver-edge.ts의 HTTP 허용 조건을 클라이언트와 동일한 HTTPS 전용으로 정정했다. 모의 HTTP·HTTPS 혼합 응답에서 HTTPS만 반환되는 것을 검증했고 오프라인 테스트 14건이 통과했다. 브라우저·외부 통신·DB·배포·Git 변경은 수행하지 않았다.
