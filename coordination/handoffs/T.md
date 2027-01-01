# T · 출판


## OS-T-001 · OS-T-002 · REVIEW

- 경로 `~/OpenSpring-forks/T`, 브랜치 `fork/T`, 기준 `8abaec8`. 독립 하위 에이전트 `/root/t_review`가 `modules/T/test.mjs` 작성 및 검토를 담당했다. 기존 인계와 다른 담당자 파일은 보존했다.
- `modules/T/library.ts`는 작품·유형별 로컬 회차 등록, 번호순 정렬, 중복 방지, HTTPS 웹툰 주소 검증, 이어보기, 도서 검색·독서 진도·개인 리뷰를 제공한다. portalEntry는 기존 portal_entries 형식 변환만 수행한다. 로컬 publish는 서버에 공개하지 않는다.
- `modules/T/controls.ts`는 회차 입력과 수동 진도·이어읽기·개인 리뷰 UI다. `modules/T/search.ts`는 Open Library 공개 메타데이터의 진행 중 요청을 병합하고 5분간 최대 32개 질의를 메모리에 저장한다. 실패는 재시도 가능하며 GitHub 런타임 호출은 없다.
- `node --test modules/T/*.mjs`로 하위 독립 검사 7개 및 `modules/T/perf-test.mjs` 3개 통과. 동일 질의 변형 4건의 모의 JSON 본문은 기존 매 요청 기준 4회 720바이트에서 1회 180바이트로 감소했다. 실제 네트워크·헤더·압축 측정은 아니다. 동일 도서·진도·이어보기 300회 반복의 추가 저장은 0회였다. 잘못된 회차·주소·평점과 검색 실패 후 재시도를 검사했다.
- 저장소에 의존성이 설치되지 않아 Node 24 TypeScript 구문 확인과 순수 모듈 검사만 실행했다. 브라우저 UI, 타입 검사, 운영 DB, 실제 외부 조회는 MAIN 통합 후 검증해야 한다. 실제 웹툰 이미지의 지연 로딩에 따라 비율 기반 스크롤 복귀 지점이 달라질 수 있다.

### MAIN 연결 요청

1. R 담당 publish.ts에서 새 novel·webtoon 등록 폼의 입력을 모두 연결한 뒤 `episodeFields(f,title)`로 반환 함수를 보관한다. 제출 때 함수의 결과를 entry.title로 쓰고 오류는 msg에 표시한다. 기존 공개 인증·권한·첨부 검증을 유지한다. 기존 DB에 별도 회차 키가 없어 서버 중복 방지는 추후 작가·유형·작품·회차 고유 제약이 필요하다.
2. 상세 화면의 독립 영역에 `readingControls({id:r.id,title:r.title,author:r.author},currentMember()?.id ?? "guest",host)`를 붙인다. 기존 공개 등록과 서재 저장은 유지한다.
3. hub.ts의 lookup에서 books 분기의 fetch와 json 호출을 `await searchBooks(term)`으로 교체하고 기존 seq 검사를 유지한다. 외부 링크 밖의 card에 `readingControls({id:result.key,title:result.title,author:note},owner)`를 추가한다. owner는 로그인 회원 UID 또는 guest다. 기존 Open Library 주소 외 GitHub API 의존성은 이 경로에서 발견되지 않았다.
4. 서재와 리뷰는 이 기기의 계정별 저장이며 서버 동기화·공개 리뷰·기기간 복구는 없다. 개인 기록 삭제 정책은 AC와, 미디어 검증은 AA와 협의한다. 서버 스키마와 운영 데이터는 변경하지 않았다. 통합 전까지 두 항목 모두 부분 구현 상태로 유지한다.

## ROUND2

fork/T · 기준 8abaec8 · OS-T-001, OS-T-002 REVIEW

- 하위 담당은 /root/serial (연재 화면), /root/shelf (서재), /root/validation (검색 예외·테스트)이다. 네 번째 qa 생성은 동시 실행 한도로 거절되어 T가 통합과 추가 검사를 맡았다.
- OS-T-001 · modules/T/serial.ts에서 로그인 사용자의 기기별 회차 발행, 작품 선택·번호 정렬, 이전·다음 화, 페이지 이어읽기를 제공한다. 공개 등록은 기존 publish.ts 담당이다. 새 작업실의 기기 원고가 서버로 자동 전송되지는 않는다.
- OS-T-002 · modules/T/entry.ts, isbn.ts, shelf.ts, library.ts, search.ts에 ISBN 검증·명시적 Open Library 검색·계정별 기기 서재·제목/저자 검색·진도·개인 리뷰·삭제를 연결했다. 캐시 응답 격리와 만료·LRU 처리를 보강했다. 기존 일반 도서 검색을 반복 호출하지 않는다. 자동 GitHub 호출 없음.
- modules/T/extra-test.mjs, search-test.mjs 추가. node --test modules/T/*.mjs 16/16 통과. 동일 검색 모의 본문 4회 720바이트에서 1회 180바이트, 동일 기록 300회 추가 쓰기 0건. tsc --noEmit --strict --target esnext --moduleResolution bundler --skipLibCheck modules/T/*.ts 통과. 운영망 및 브라우저 실행 없음.
- MAIN은 modules/T/entry.ts의 mount(host,{mode,query,userId})를 novel/webtoon/books/shelf 전용 빈 영역에서 호출하고 경로·계정 변경 전 반환 정리 함수를 호출한다. 기존 controls.ts를 중복 마운트하지 않는다. 로그아웃 시 userId는 null이다. 로컬 저장은 계정별 키 분리이며 기기 암호화·공개 리뷰·서버 동기화는 지원하지 않는다. 공개 회차 중복 제약 및 원격 서재 연결은 이전 인계의 공통 화면·DB 검토가 필요하다. 실제 ISBN 조회 및 화면 동작 검증은 MAIN에 남긴다.

## ROUND2-4

네 번째 독립 검토자 `/root/t_fourth`가 150장 웹툰의 3번째 장을 정수 백분율로 복원하면 2번째 장이 되는 오류를 읽기 전용 산술 검사로 재현했다. modules/T/library.ts와 serial.ts에서 정확한 페이지 인덱스를 함께 저장하고 이전 기록에만 백분율 환산을 적용했다. modules/T/extra-test.mjs에 201장 중 동일한 백분율의 두 페이지를 구분하는 회귀 검사를 추가했다. 엄격한 TypeScript 검사와 Node 단위 검사 17건이 통과했다. 브라우저·외부 통신·DB·배포·Git 변경은 수행하지 않았다.
