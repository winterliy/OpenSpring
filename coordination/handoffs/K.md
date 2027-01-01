# K · 검색 화면


## OS-K-001~003 · REVIEW

- 경로 `~/OpenSpring-forks/K` · 브랜치 `fork/K` · 기준 `8abaec8`.
- 독립 읽기 검토 `/root/k_review` (도구가 반환한 하위 ID). 검색 카드가 통합 첫 페이지에만 표시되고 자동완성이 로컬 기록·문서를 사용함을 확인했다. K 파일에 GitHub 직접 호출이 없다. 날씨는 services.ts의 Open-Meteo 캐시를 사용한다. answers.ts·answers.css는 유지했다.
- topics.ts에서 공개 실검 요청과 결과를 탭 메모리에서 최대 60초 공유하고 화면 교체·숨김 시 중복 갱신을 줄였다. 동일 계정·제목의 진행 중인 투표를 합치며 철회 시 진행 중인 전송 종료 후 삭제 요청과 재조회를 수행한다.
- suggest.ts는 아이콘 HTML을 재사용하고 Shift+Delete로 선택한 기록을 삭제한다. 개별·전체 삭제 시 선택 전 입력을 복원한다.
- 신규 modules/K/topics-test.mjs와 modules/K/suggest-test.mjs. Node 24에서 각각 node로 실행하고 git diff --check 통과. 모의 RPC로 30초간 4회 진입 시 hot_topics 4회에서 1회로 감소했다. 실제 바이트는 측정하지 않았다. 만료·숨김·동의 철회·중복 투표와 아이콘 재사용·기록 삭제를 검사했다.
- supabase/migrations/20270101132020_topics_and_notebooks.sql에서 최근 1시간 및 서로 다른 회원 3명 기준 확인. 운영 DB와 실제 만료 응답, 탭 간 철회 동기화는 미검증. 의존성 없는 작업 공간에서 모의 DOM으로 검사했으며 MAIN에서 타입 검사·브라우저 회귀 검사와 혼합 페이지 이동을 확인해야 한다.
- I/MAIN 요청. search.ts의 빈 입력에 최근 기록이 있으면 전체 문서 정렬 전에 반환하고 web-index.json을 페이지별로 재요청하는 부분은 캐시 검토. DB 변경·외부 발송·Git 기록 작업 없음.

## ROUND2

- fork/K · 기준 8abaec8 · REVIEW. 새 하위 ID /root/cards, /root/suggestions, /root/paging. 네 번째 생성은 동시 한도로 실패하여 K가 직접 카드 조건·실검 검증을 수행했다.
- OS-K-001 · answers.ts에 단위 별칭과 숫자 입력 보정, 계산식 길이 제한, 시계 포맷터 재사용과 숨김 탭 처리 적용. modules/K/cards-test.mjs에서 검색어에 따른 카드 4종 선택과 제외 조건 확인.
- OS-K-002 · topics.ts 동의 상태를 다른 탭의 storage 변경과 동기화하고 실패 응답의 재시도 대기를 10초로 단축. modules/K/topics-test.mjs에서 30초 내 4회 진입의 조회 4회→1회, 철회·중복·숨김·저장소 변경 확인. modules/K/ranking-test.mjs에서 기존 마이그레이션 SELECT를 메모리 SQLite용 시각·테이블명으로 치환해 공개 제목, 서로 다른 3명, 1시간 경계, 철회 후 제외 검증.
- OS-K-003 · suggest.ts에서 재연결 시 이전 리스너 해제, 한글 조합과 중복 입력의 반복 조회 제거. modules/K/suggest-test.mjs에서 기록 개별·전체 삭제, IME·수정 키·빈 목록 검증. modules/K/paging-test.mjs에서 search.ts의 탭·경로·결과 혼합·이전/다음 링크와 오프셋 검사. K 범위 자동 GitHub 요청 없음.
- Node 24로 각 modules/K/*-test.mjs 실행 통과. 공유 의존성·Vite 타입을 연결한 임시 설정으로 담당 TS 세 파일 타입 검사 및 git diff --check 통과. DB 변경 없음. 네트워크 전송 바이트와 운영 PostgreSQL, 실제 브라우저 동작은 확인하지 않았다.
- MAIN은 위 TS 3개와 테스트 5개를 함께 통합하고 브라우저에서 탭 이동·한글 조합·권한 전환·외부 검색 혼합을 확인한다. search.ts 내부 구조가 바뀌면 paging-test의 추출 경계도 확인한다.

## ROUND2-4

- 새 하위 ID `/root/k_fourth` · 읽기 전용 독립 검토. IME 확정 뒤 추가 input 이벤트 없이 방향키로 제안을 선택하고 접미사를 지우면 같은 제안을 다시 선택할 수 없는 오류를 재현했다.
- `suggest.ts`의 move에서 조합 직후 중복 판정 값을 초기화했다. `modules/K/suggest-test.mjs`에 문 → 문 검색 → 문 → 재선택 사례를 추가해 수정 전 실패, 수정 후 통과 확인. 기존 Node 검사와 git diff --check 통과. 실제 브라우저 검증은 MAIN 담당이다.
