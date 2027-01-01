# OpenSpring

**nO Springs attached**

[검색](https://winterliy.github.io/OpenSpring/) · [Writer](https://winterliy.github.io/OpenSpring/#writer) · [시각화 예제](https://winterliy.github.io/OpenSpring/#w/%EC%8B%9C%EA%B0%81%ED%99%94)

## 기여하기

이메일 인증 후 Writer에서 문서를 편집하고 게시합니다. 사이트 코드 변경은 PR을 사용합니다.

메타데이터는 [예제](https://winterliy.github.io/OpenSpring/#w/OpenSpring)처럼 한 줄씩 입력합니다. 제목은 고유해야 합니다. 사이트 게시에는 첫 줄 구분자 바로 아래에 title 필드가 필요합니다. 본문 문법은 [안내](https://winterliy.github.io/OpenSpring/#w/%EB%AC%B8%EB%B2%95%20%EC%95%88%EB%82%B4)를 참고하세요. 임의 스크립트, CSS, JSX는 지원하지 않습니다. 초안과 즐겨찾기는 해당 브라우저에만 보관됩니다.

## 개발

Node 24와 Google Chrome을 사용합니다. npm ci 후 npm run dev로 실행하고 npm run build 후 npm test로 검사합니다.

Supabase wiki_current에서 문서를 읽고 브라우저에서 검색 색인을 구성합니다. 빌드에는 문서나 Git 기록이 필요하지 않습니다.

나무위키식 파일 표기는 `[[파일:photo.webp|width=320]]` 형태이며 파일은 public/images/에 둡니다. 관계도는 최근 문서 60개까지 표시합니다.

## 첨부와 발표

Writer에서 사진·동영상·오디오를 선택하거나 붙여넣어 미리 봅니다. 첨부 공개 업로드를 누르면 Supabase Storage에 공개되고 본문에 공개 주소가 들어갑니다. 파일당 최대 10MB, 회원당 하루 10개입니다. 게시 전에 공개되므로 민감한 자료는 첨부하지 마세요.

photo, gallery, video, audio, youtube, link 코드 블록은 한 줄당 주소 | 설명 형식입니다. 외부 사이트는 프레임 정책에 따라 미리보기가 제한됩니다. 발표는 1·2단계 제목에서 화면을 분할합니다. 좌우 방향키와 Esc를 지원합니다. 인쇄는 브라우저의 PDF 저장 기능을 활용하세요.

## 둘러보기와 이력

검색 결과를 제목·본문·분류로 좁힐 수 있습니다. 키보드 / 로 검색창에 이동하고 ? 로 특수 기능을 엽니다. 최근 본 문서는 브라우저에 최대 30건을 저장하며 최근 본 문서 화면에서 삭제할 수 있습니다. 오른쪽 아래 설정 버튼은 본문 글자 크기를 순환합니다.

기존 43개 문서의 Git 버전 59건은 wiki_archive에서 읽습니다. 신규 버전은 wiki_revisions에 저장합니다. 역사 화면에서 원문, 비교와 Writer 복원을 제공합니다.

.ispr은 나무마크 일부와 Markdown을 조합한 문법입니다. 중첩 문법 전체를 지원하지 않으며 Markdown의 ## 제목과 충돌하는 주석은 ##바로쓰기 형식만 처리합니다. 본문 예시는 https://winterliy.github.io/OpenSpring/#w/%ED%91%9C%20%EB%A7%8C%EB%93%A4%EA%B8%B0, https://winterliy.github.io/OpenSpring/#w/%EB%82%A0%EC%A7%9C%20%EB%A7%A4%ED%81%AC%EB%A1%9C, https://winterliy.github.io/OpenSpring/#w/%EB%AC%B8%EC%84%9C%20%EC%97%B0%EA%B2%B0에서 확인할 수 있습니다.

## 생활 서비스와 고객센터

홈에서 전체서비스, 날씨와 고객센터를 열 수 있습니다. 날씨는 [Open-Meteo](https://open-meteo.com/)의 비상업용 공개 예보 API를 사용합니다. 홈을 열면 선택한 도시의 대표 좌표를 보내며 기기 위치 권한은 요청하지 않습니다. 선택 도시는 브라우저에 저장하고 예보는 탭에서 10분 동안 재사용합니다. 상업 운영으로 전환할 때는 API 이용 조건을 재검토하세요.

고객센터의 문의 유형을 선택하면 OpenSpring 공개 문의 게시판으로 이동합니다. 로그인 후 직접 제출한 내용은 공개되므로 비밀번호나 개인정보를 포함하지 마세요.

## 0.2 위키와 검색

[엔진별 비교](https://winterliy.github.io/OpenSpring/#w/OpenSpring%20%EC%97%94%EC%A7%84%20%EB%B9%84%EA%B5%90) · [문서 도구](https://winterliy.github.io/OpenSpring/#w/%EB%AC%B8%EC%84%9C%20%EB%8F%84%EA%B5%AC) · [검색 예시](https://winterliy.github.io/OpenSpring/#w/%EA%B2%80%EC%83%89%20%EA%B0%80%EC%9D%B4%EB%93%9C)

통합검색은 웹에서 현재 문서를 가져온 뒤 구성합니다.

문단의 편집 링크는 Writer에서 전체 파일을 열고 해당 부분을 선택합니다. 호환되는 제목 수가 다른 문서에서는 잘못된 위치 선택을 피하기 위해 문단 편집 링크를 숨깁니다. § 기호는 문단 주소를 복사합니다. 번호 기반이라 문단 순서가 바뀌면 다른 문단으로 연결될 수 있습니다.

토론, 편집 요청, 고객센터는 Supabase wiki_posts에서 각각 최신 글 100개를 표시합니다. 인증 회원은 글과 답글을 쓸 수 있고 관리자는 글을 마감하거나 다시 열 수 있습니다. 내부 문서 색인은 브라우저에서 검색하며 최근 검색어는 15개까지 이 기기에 남습니다.

## 프로젝트와 문서 도구

[공개 저장소 목록](https://winterliy.github.io/OpenSpring/#projects) · [INAZINA 가이드](https://winterliy.github.io/OpenSpring/#inazina) · [문서 예제](https://winterliy.github.io/OpenSpring/#w/%EC%9D%B8%ED%84%B0%EB%9E%99%ED%8B%B0%EB%B8%8C%20%EB%AC%B8%EC%84%9C%20%EB%A7%8C%EB%93%A4%EA%B8%B0)

저장소 목록은 repositories.json에 기록한 공개 스냅샷입니다. INAZINA 명령어 검색은 https://winterliy.github.io/OpenSpring/#w/INAZINA%2F%EB%AA%85%EB%A0%B9%EC%96%B4의 데이터 표를 읽습니다. 계정 정보나 서비스 API에 접근하지 않습니다.

문서 구독과 선택 문장 의견은 현재 브라우저에 보관합니다. 편집 요청은 사이트에 직접 게시합니다.

분석표는 필터링한 행의 숫자 열을 집계합니다. SUM, AVG, RATIO는 같은 행의 원본 숫자 열을 참조하며 수식의 결과를 다시 참조할 수 없습니다. 외부 자료는 독자가 열기를 눌렀을 때만 불러오며, 제공자의 권한 및 프레임 제한이 적용됩니다.

## 사이트 편집 운영

Supabase Auth에서 이메일 가입과 확인을 사용한다. 로그인 세션은 탭의 sessionStorage에, Writer의 초안은 localStorage에 남는다. 공유 기기에서는 로그아웃 후 초안도 지운다. 공개 문서, 요약, 자동 필명과 시각은 변경 이력에 남으므로 삭제가 필요한 개인정보는 운영자에게 신고한다.

* 현재 프로젝트의 기본 발신기는 조직 팀원에게만 메일을 보낸다. 외부 가입을 열 때는 Supabase Auth의 SMTP 설정에 발신자 인증을 마친 공급자를 연결하고 사이트 URL 및 허용 주소를 https://winterliy.github.io/OpenSpring/ 으로 설정한다. 실제 외부 주소에서 가입, 확인, 로그인까지 시험한 뒤 cloud.ts의 팀원 안내를 갱신한다. SMTP 자격 증명과 관리자 키는 클라이언트에 넣지 않는다.
* supabase/migrations의 첫 마이그레이션은 저장소와 읽기 정책을 만든다. 초기 데이터는 public/posts.json의 Title, Source, Date를 각각 title, source, edited_at으로 옮기고 revision 1, author OpenSpring, summary 초기 문서로 한 번 적재했다. 두 번째 마이그레이션부터 인증된 사용자만 새 버전을 추가할 수 있다. 기존 행 갱신·삭제는 허용하지 않는다.
* 관리자는 wiki_private.editors의 alias로 편집자를 확인하고 blocked 값을 설정할 수 있다. 비공개 테이블은 API 읽기 정책을 두지 않는다. 신규 버전이 충돌하면 초안을 보존하고 최신 문서와 다시 비교한다.
* 연결 장애 시 같은 브라우저에 캐시된 마지막 문서를 표시합니다. 최초 접속 시에는 네트워크가 필요합니다.

## 이메일 계정과 관리자

대시보드 계정과 위키 계정은 별개다. 조직 관리자는 Supabase Dashboard의 Authentication → Users에서 직접 소유를 확인한 전용 이메일과 강력한 비밀번호로 사용자를 생성한다. 소셜 로그인에 쓰지 않는 주소를 사용한다. 본인이 소유한 이메일만 직접 확인 처리한다. 해당 사용자의 UID를 복사해 SQL Editor에서 다음 쿼리의 UID 자리에 넣는다.

```sql
insert into wiki_private.admins(user_id)
values ('UID'::uuid)
on conflict do nothing;
```

일반 계정은 관리자를 임명할 수 없다. 권한 회수는 SQL Editor에서 아래 명령을 실행한다.

```sql
delete from wiki_private.admins where user_id = 'UID'::uuid;
```

[사이트 관리](https://winterliy.github.io/OpenSpring/#admin)는 비밀번호로 로그인한 등록 관리자의 유효한 세션만 허용한다. Google 등 다른 인증 수단이 연결된 계정은 관리 권한을 사용할 수 없다. 사이트 공지, 일반 회원의 전체 편집 중지, 문서별 보호, 필명별 편집 차단, 최근 50건의 관리 이력을 제공한다. 공지는 페이지 이동 또는 새로고침 시 갱신된다.



## 로그인 후 개인 도구와 운영 범위

메모, 캘린더와 갈피는 Supabase personal_items에 저장합니다. 본인만 조회, 수정, 삭제할 수 있고 종류별 최근 1,000개를 불러옵니다. 갈피는 HTTPS 링크를 보관합니다. QR코드는 브라우저에서 생성하며 입력한 데이터는 서버로 보내지 않습니다. 로그인 카드의 최근 문서, 초안, 즐겨찾기와 구독 정보는 기존 기기 저장소 기준입니다. 공유 기기에서는 기록을 정리하세요.

문서, 게시판, 고객센터와 첨부 저장에는 GitHub 계정이 필요하지 않습니다. 사이트 코드 배포에는 GitHub Pages를 사용합니다.

## 커뮤니티와 검색

이메일과 비밀번호로 로그인합니다. 외부 회원 가입 인증 메일은 Supabase에서 별도 SMTP를 연결해야 합니다. #account에서 내 공간과 개인 도구를 확인할 수 있습니다.

#cafe와 #blog는 공개 공간입니다. 계정당 카페 5개, 블로그 1개까지 개설합니다. 카페는 운영자와 가입 회원이 글과 답글을 씁니다. 블로그 글은 운영자만 쓰며 회원은 구독과 답글 작성이 가능합니다. 가입과 구독 내역은 본인만 조회합니다. 게시판은 최근 100건을 검색합니다.

통합검색 첫 페이지에서 Crossref, Open Library와 한국어 위키백과에 검색어를 전송합니다. 상단 설정에서 자동 조회를 끌 수 있습니다. 외부 검색 탭은 직접 요청할 때 조회합니다. 인구, GDP, 실업률, 소비자물가, 기대수명, 출산율 등은 세계은행에 대한민국 지표 코드만 보내 최근 수치를 확인합니다. Google, Google 학술검색, KOSIS, 네이버는 검색 결과로 이동하는 링크입니다.

## 서비스 운영

전체서비스에서 이름으로 검색하거나 주제별로 둘러봅니다. INAZINA Workspace와 광장은 INAZINA 로컬 환경 전용 링크입니다. 일반 인터넷 방문자에게는 열리지 않습니다.

- 개인 기록과 여행 계획은 personal_items의 본인 행에 저장합니다. 가계부는 최근 1,000건 중 선택 월과 검색어에 맞는 금액을 합산합니다.
- 회원 게시물은 portal_entries에 저장합니다. 공개 댓글과 비공개 회원 메일, 쪽지, 도란, 폼 응답은 portal_letters에서 접근 정책으로 분리합니다. 메일은 사이트 내부용입니다. 채팅은 화면이 열려 있을 때 5초 간격으로 갱신합니다. 폼 응답은 회원별 한 번이며 회수한 뒤 다시 제출할 수 있습니다.
- 상영관과 찰나는 직접 재생 가능한 HTTPS 파일을 사용합니다. Storage 업로드는 10MB, 하루 10개 제한을 공유합니다. 글을 삭제해도 업로드된 공개 파일은 별도 관리합니다.
- 라이브는 카메라와 마이크를 사용하는 소규모 WebRTC 직접 연결입니다. 회원이 시청을 요청하고 방송자가 승인합니다. Supabase Realtime은 연결 신호를 전달합니다. Google STUN을 사용하고 TURN 중계가 없어 일부 네트워크에서는 연결되지 않습니다. 녹화와 다시보기는 제공하지 않습니다.
- 지도는 Leaflet과 OpenStreetMap 표준 타일, Photon 공개 검색을 사용합니다. 지도 검색 API 주소는 VITE_GEOCODER로 교체할 수 있습니다. 검색어는 직접 제출할 때만 전송합니다. 지도 핀은 브라우저에 저장하고 개인정보센터에서 지웁니다. 공개 서비스의 사용량 정책을 준수하고 대규모 트래픽 전에는 전용 공급자로 전환합니다.
- 쇼핑·중고거래는 공개 등록과 쪽지 문의를 제공합니다. 광고는 무료 홍보 게시판입니다. 티켓, 교통, 호텔, 기부, 금융 거래는 외부 기관에서 진행하며 이 사이트는 결제나 송금을 처리하지 않습니다.

### 문단과 공동 초안

`==# 제목 #==` 문단은 처음에 접혀 있습니다. `[[문서#s-1.2]]`와 `[[문서#제목]]`은 해당 문단으로 이동합니다. 별도 줄에 `![[문서#제목]]`을 쓰면 하위 문단까지 포함합니다. Writer에서 문단 구성, 게시 전 검사, 초안 기록과 클라우드 초안을 사용할 수 있습니다.

클라우드에 저장할 때 편집자 별칭 한 명을 지정할 수 있습니다. 비교 후 불러온 사본을 수정하고 저장하세요. 다른 사람이 먼저 저장한 경우 다시 비교해야 합니다. 개인 속성과 로컬 초안은 작업공간에서 평문 JSON으로 백업합니다. 코드박스는 JavaScript, TypeScript, SQL을 실행합니다. TypeScript는 타입 검사 없이 변환합니다.

### 검색과 계정

웹 탭은 `node scripts/crawl.mjs`로 만든 공개 색인을 사용합니다. INAZINA와 Go, Python, Rust 문서의 허용 경로별로 최대 8개 URL을 방문합니다. 예약 배포는 매일 UTC 20시 23분에 색인을 갱신합니다. 실시간 인기 검색은 홈에서 동의한 계정의 공개 문서 제목만 집계합니다. 1시간 내 서로 다른 회원 3명부터 노출하며 만료된 집계 행은 다음 참여 요청에서 정리합니다.

로그인 창에서 이메일을 입력하고 비밀번호 찾기를 선택합니다. 요청한 브라우저에서 최신 메일 링크를 여세요. 외부 회원에게 보내려면 Supabase 발신 메일 설정이 필요합니다.
