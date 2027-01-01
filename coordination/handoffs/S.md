# S · 영상


## OS-S-001 · OS-S-002 · OS-S-003 — REVIEW

- 기준 `8abaec8`, `fork/S`, `~/OpenSpring-forks/S` (MAIN 옆 독립 작업 공간). 기존 기록 보존. 하위 검토 ID `/root/s_review`가 독립 검사 5건을 작성하고 통과했다. 재귀 생성 없음.
- `modules/S/model.ts`는 채널 우선 추천, 중복 제거, 구독·좋아요·재생목록 상태, 날짜 검증, 재생 가능한 HTTPS 주소 검사 및 목록 전용 필드를 정의한다.
- `modules/S/shelf.ts`는 작성자별 필터, 세로 스크롤 피드, 사용자 동작 후 단일 플레이어, 작성자 전용 준비 일정 등록·수정·취소를 제공한다. 브라우저 기기별로 계정을 구분하며 구독·반응·저장 목록은 종류별 최대 500개다. 실시간 송출 경로는 추가하지 않았다.
- `modules/S/review-test.mjs`는 모형 상태·순위·HTTPS·라이브 차단 설정과 기존 DB 정책을 검사한다. `modules/S/shelf-test.mjs`는 모의 DOM에서 사용자 조작과 데이터량을 검증한다.
- Node 24에서 `node --test modules/S/*.mjs` 8건 통과. `tsc --noEmit --target esnext --strict --moduleResolution bundler modules/S/model.ts modules/S/shelf.ts` 통과. 로컬 설치가 없어 MAIN의 기존 tsc 실행 파일만 사용했다. `git diff --check` 통과.
- 기존 목록 1회 응답을 재사용한다. 모의 100건에 같은 목록 필드만 반환할 때 JSON 18,671 → 13,671바이트로 약 26.8% 감소한다. 적용 전후 실제 회선 수치는 미측정이다. 필터·추천·채널·검색 등 추가 fetch 0회, 재생 전 src 할당 0회, 같은 영상 두 번 선택 시 할당 1회, 다음 영상 선택 시 이전 플레이어 해제 확인. GitHub API·CDN 의존성 없음.

### MAIN 연결 요청

공통 `publish.ts`는 S 권한 밖이라 수정하지 않았다. 다음 연결이 필요하며 지금은 모듈 단위 검증만 끝났다.

1. `import { videoListColumns, mediaURL } from "./modules/S/model";` 추가. 목록 쿼리만 `.select(video ? videoListColumns : "*")`로 변경한다. 상세 쿼리는 기존 유지. 목록에서 `me`를 쓰지 않으므로 `portal_identity` RPC는 상세로 옮길 수 있다.
2. 목록의 최초 `draw();` 직후 return 앞에 아래 코드를 넣는다. 필터를 입력할 때마다 재호출하지 않는다.

```ts
if (kind === "clip" || kind === "series") {
  const { mountShelf } = await import("./modules/S/shelf");
  if (list.isConnected) mountShelf(list, query, data as Entry[], kind, currentMember()?.id ?? "");
}
```

3. 라이브 상세 `if (kind === "live" && !streamingEnabled)`의 `host.append(start);` 직후 아래 코드를 넣는다. 기존 studio()는 차단 중 호출되지 않으므로 해당 경로로 예약을 연결하면 안 된다.

```ts
const { mountSchedule } = await import("./modules/S/shelf");
if (host.isConnected) mountSchedule(host, r, me, currentMember()?.id ?? "");
```

4. 영상 상세의 `if (!safe(path)) continue;`를 `if (!(video ? mediaURL(path) : safe(path))) continue;`로 보강하고 실제 브라우저에서 목록 및 경로 전환을 시험한다. 기존 라이브 예약 댓글은 공통 댓글 경로를 유지한다.

### 남은 범위

작성자 로컬 일정은 공개 예약 공지나 자동 송출이 아니다. 기존 댓글 외 전용 실시간 채팅, 서버 동기화, 최근 100건 밖 저장 영상 재조회, 운영 DB·브라우저·미디어 제공자 검증은 미완료다. 일정 및 구독은 브라우저 저장소 삭제 시 사라진다. URL 문자열 검사로 확장자를 숨긴 스트림까지 판별할 수 없다. 기존 라이브 UI와 신호 차단은 유지했다. DB 변경·운영 호출 없음.

## ROUND2

기준 fork/S · 8abaec8 · REVIEW. 신규 하위 /root/chat, /root/library, /root/sync 세 명이 각각 대화, 목록, 백업을 구현하고 모의 검사를 수행했다. 네 번째 생성은 동시 실행 한도로 실패해 S가 통합과 예외 검사를 직접 진행했다.

- OS-S-001 — modules/S/entry.ts, library.ts, shelf.ts에서 series와 clip의 채널·추천·구독·저장 목록을 연결했다. 최신 100개 및 저장 목록과 반응에서 빠진 UUID만 40개씩 추가 조회한다. 계정 전환 시 화면 정리, 비회원 탭 저장소 분리, 실패 재시도, 닫기 시 요청 취소를 적용했다. modules/S/sync.ts와 sync.sql은 개인별 수동 백업·복원·삭제 및 RLS 초안이다. 적용 전에는 기기 저장만 가능하다.
- OS-S-002 — clip 세로 피드와 좋아요 기록, 단일 플레이어, 화면 종료 시 재생 자원 해제를 연결했다. 영상은 사용자가 선택한 뒤에만 로드한다.
- OS-S-003 — live에서 작성자 전용 기기 일정 등록·수정·취소와 modules/S/chat.ts의 회원용 공개 댓글 대화를 연결했다. 최근 30건 수동 갱신 및 중복 전송 차단을 지원한다. 공개 방송 예약 발행, 자동 송출, 실시간 스트리밍은 제공하지 않는다. 방송 소개 댓글과 같은 데이터이며 비공개 채팅이 아니다.

MAIN은 기존 1차 publish.ts 직접 호출 지침을 대체하여 modules/S/entry.ts의 mount(host, {mode, query, userId})만 한 번 호출하고 경로 변경 시 반환 함수를 실행한다. userId는 로그인 UUID 또는 null이다. 기존 목록과 별개로 펼칠 때만 조회하며 기존 화면 쿼리를 공유하지 않는다. GitHub 호출은 없다. SQL 초안은 MAIN 검토 후 적용 대상이다. 기존 상세 페이지의 미디어 URL 검사 보강은 공통 담당에게 남는다.

검증은 node --test modules/S/*.mjs 10건 통과. 신규 modules/S/round2-test.mjs에서 164회 참조를 누락 UUID 81개로 줄여 40·40·1의 세 번으로 처리하고 게스트 분리, 중단, 오류 전파를 확인했다. MAIN 의존성 경로와 @types/qrcode를 지정한 임시 설정으로 tsc noEmit 검사 통과. git diff --check 통과. 브라우저·실제 DB·배포·외부 발송은 수행하지 않았다. MAIN에서 실제 라우팅과 운영 권한을 확인해야 한다.

## ROUND2-4

독립 검토자 /root/r2_fourth가 최근 100건 밖의 미예약 방송 직접 링크에서 일정·대화에 접근하지 못하는 문제를 확인했다. modules/S/entry.ts에서 ctx.query를 전달하고 modules/S/library.ts에서 유효한 방송 UUID를 누락분 배치에 포함한다. 저장소 읽기 실패에도 직접 조회를 유지한다. modules/S/round2-test.mjs에 저장소 차단, 기존 항목 중복 요청 방지, 잘못된 ID 제외 검사를 추가했다. node --test modules/S/*.mjs 11건 및 git diff --check 통과. MAIN은 live 상세에서 ctx.query에 방송 UUID를 전달해야 한다. 브라우저·외부 통신·실제 DB 검증은 수행하지 않았다.
