# OpenSpring

**nO Springs attached**

[검색](https://winterliy.github.io/OpenSpring/) · [Writer](https://winterliy.github.io/OpenSpring/#writer) · [시각화 예제](posts/visual.ispr)

## 기여하기

이메일 인증 후 Writer에서 문서 편집과 게시가 가능합니다. 공개 원문과 변경 기록은 Supabase에서 읽고, 오프라인 백업은 저장소의 posts/에서 생성합니다. 일반 문서 편집은 PR이 필요 없습니다. 사이트 코드와 저장소 미디어 변경에는 GitHub PR을 사용합니다.

메타데이터는 [예제](posts/openspring.ispr)처럼 한 줄씩 입력합니다. 제목은 고유해야 합니다. 사이트 게시에는 첫 줄 구분자 바로 아래에 title 필드가 필요합니다. 본문 문법은 [안내](posts/guide.ispr)를 참고하세요. 임의 스크립트, CSS, JSX는 지원하지 않습니다. 초안과 즐겨찾기는 해당 브라우저에만 보관됩니다.

## 개발

Node 24, Go, Rust, Google Chrome을 사용합니다. npm ci 후 npm run dev로 실행합니다. 문서가 변경되면 npm run catalog로 목록을 다시 만듭니다. npm run build 후 npm test로 프로덕션 결과를 검사합니다.

Rust가 문서 크기와 기본 문법을 검사하고 Go가 posts/와 Git 이력을 읽어 JSON을 만듭니다. TypeScript가 브라우저에서 검색과 렌더링을 담당합니다. 소규모 문서 모음을 위한 초기 버전으로 전체 문서를 한 번에 가져옵니다.

나무위키식 파일 표기는 `[[파일:photo.webp|width=320]]` 형태이며 파일은 public/images/에 둡니다. 관계도는 최근 문서 60개까지 표시합니다.

## 첨부와 발표

Writer의 사진·동영상·오디오·YouTube·외부 링크 버튼으로 HTTPS 주소를 입력합니다. 파일 선택, 드롭, 이미지 붙여넣기도 가능합니다. 여러 사진은 gallery 블록으로 묶입니다. 로컬 미리보기는 현재 탭의 임시 주소를 사용합니다. 파일은 .ispr에 포함되지 않으므로 원본을 public/media/에 같은 이름으로 추가해 함께 PR을 올리세요. 파일명 충돌과 공개해도 되는 자료인지 확인하세요.

photo, gallery, video, audio, youtube, link 코드 블록은 한 줄당 주소 | 설명 형식입니다. 외부 사이트는 프레임 정책에 따라 미리보기가 제한됩니다. 발표는 1·2단계 제목에서 화면을 분할합니다. 좌우 방향키와 Esc를 지원합니다. 인쇄는 브라우저의 PDF 저장 기능을 활용하세요.

## 둘러보기와 이력

검색 결과를 제목·본문·분류로 좁힐 수 있습니다. 키보드 / 로 검색창에 이동하고 ? 로 특수 기능을 엽니다. 최근 본 문서는 브라우저에 최대 30건을 저장하며 최근 본 문서 화면에서 삭제할 수 있습니다. 오른쪽 아래 설정 버튼은 본문 글자 크기를 순환합니다.

빌드 시 각 문서의 같은 경로에서 최근 30개 Git 버전을 public/revisions 아래에 생성합니다. 전체 이력 비교를 위해 GitHub Actions에서는 저장소 전체 이력을 가져옵니다. 문서 역사와 Writer의 변경 비교는 줄 단위입니다. 이동·삭제 이력과 전체 변경은 GitHub에서 확인하세요. 토론과 편집 요청은 사이트에 게시합니다. 이전 GitHub Issues와 PR은 원래 저장소에서 확인할 수 있습니다.

.ispr은 나무마크 일부와 Markdown을 조합한 문법입니다. 중첩 문법 전체를 지원하지 않으며 Markdown의 ## 제목과 충돌하는 주석은 ##바로쓰기 형식만 처리합니다. 본문 예시는 posts/tables.ispr, posts/dates.ispr, posts/links.ispr에서 확인할 수 있습니다.

## 생활 서비스와 고객센터

홈에서 전체서비스, 날씨와 고객센터를 열 수 있습니다. 날씨는 [Open-Meteo](https://open-meteo.com/)의 비상업용 공개 예보 API를 사용합니다. 홈을 열면 선택한 도시의 대표 좌표를 보내며 기기 위치 권한은 요청하지 않습니다. 선택 도시는 브라우저에 저장하고 예보는 탭에서 10분 동안 재사용합니다. 상업 운영으로 전환할 때는 API 이용 조건을 재검토하세요.

고객센터의 문의 유형을 선택하면 OpenSpring 공개 문의 게시판으로 이동합니다. 로그인 후 직접 제출한 내용은 공개되므로 비밀번호나 개인정보를 포함하지 마세요.

## 0.2 위키와 검색

[엔진별 비교](posts/engines.ispr) · [문서 도구](posts/tools.ispr) · [검색 예시](posts/search.ispr)

빌드 과정에서 scripts/catalog.mjs가 MiniSearch 색인과 공개 Git 변경 기록을 만듭니다. Git 커밋 작성자 표시 이름, 날짜, 요약과 파일 경로가 노출됩니다. 이메일은 별도로 추출하지 않습니다. 문서별 편집 권한과 복원은 GitHub에서 관리합니다.

문단의 편집 링크는 Writer에서 전체 파일을 열고 해당 부분을 선택합니다. 호환되는 제목 수가 다른 문서에서는 잘못된 위치 선택을 피하기 위해 문단 편집 링크를 숨깁니다. § 기호는 문단 주소를 복사합니다. 번호 기반이라 문단 순서가 바뀌면 다른 문단으로 연결될 수 있습니다.

토론, 편집 요청, 고객센터는 Supabase wiki_posts에서 각각 최신 글 100개를 표시합니다. 인증 회원은 글과 답글을 쓸 수 있고 관리자는 글을 마감하거나 다시 열 수 있습니다. 외부 검색 탭에서만 위키백과에 검색어를 보냅니다. 일반 검색은 브라우저 안에서 실행되며 최근 검색어는 15개까지 이 기기에 남습니다.

## 프로젝트와 문서 도구

[공개 저장소 목록](https://winterliy.github.io/OpenSpring/#projects) · [INAZINA 가이드](https://winterliy.github.io/OpenSpring/#inazina) · [문서 예제](posts/interactive.ispr)

저장소 목록은 repositories.json에 기록한 공개 스냅샷입니다. INAZINA 명령어 검색은 posts/inazina/commands.ispr의 데이터 표를 읽습니다. 계정 정보나 서비스 API에 접근하지 않습니다.

문서 구독, 체크 상태, 선택 문장 의견과 대체 문장은 현재 브라우저의 로컬 저장소에 보관합니다. 다른 기기에 자동으로 동기화하지 않습니다. GitHub 공개 제안 초안 링크를 누르면 선택한 문장과 의견이 GitHub 작성 화면으로 전달됩니다. 공개 제출은 사용자가 직접 합니다. 이전 버전 복원은 Writer 초안에만 적용됩니다.

분석표는 필터링한 행의 숫자 열을 집계합니다. SUM, AVG, RATIO는 같은 행의 원본 숫자 열을 참조하며 수식의 결과를 다시 참조할 수 없습니다. 외부 자료는 독자가 열기를 눌렀을 때만 불러오며, 제공자의 권한 및 프레임 제한이 적용됩니다.

## 사이트 편집 운영

Supabase Auth에서 이메일 가입과 확인을 사용한다. 로그인 세션은 탭의 sessionStorage에, Writer의 초안은 localStorage에 남는다. 공유 기기에서는 로그아웃 후 초안도 지운다. 공개 문서, 요약, 자동 필명과 시각은 변경 이력에 남으므로 삭제가 필요한 개인정보는 운영자에게 신고한다.

* 현재 프로젝트의 기본 발신기는 조직 팀원에게만 메일을 보낸다. 외부 가입을 열 때는 Supabase Auth의 SMTP 설정에 발신자 인증을 마친 공급자를 연결하고 사이트 URL 및 허용 주소를 https://winterliy.github.io/OpenSpring/ 으로 설정한다. 실제 외부 주소에서 가입, 확인, 로그인까지 시험한 뒤 cloud.ts의 팀원 안내를 갱신한다. SMTP 자격 증명과 관리자 키는 클라이언트에 넣지 않는다.
* supabase/migrations의 첫 마이그레이션은 저장소와 읽기 정책을 만든다. 초기 데이터는 public/posts.json의 Title, Source, Date를 각각 title, source, edited_at으로 옮기고 revision 1, author OpenSpring, summary 초기 문서로 한 번 적재했다. 두 번째 마이그레이션부터 인증된 사용자만 새 버전을 추가할 수 있다. 기존 행 갱신·삭제는 허용하지 않는다.
* 관리자는 wiki_private.editors의 alias로 편집자를 확인하고 blocked 값을 설정할 수 있다. 비공개 테이블은 API 읽기 정책을 두지 않는다. 신규 버전이 충돌하면 초안을 보존하고 최신 문서와 다시 비교한다.
* 페이지를 불러오면 공개 최신 버전으로 검색 색인을 구성한다. 백업은 빌드 시점의 저장소 문서만 포함하며 DB 게시물이 Git에 자동 복제되지는 않는다. DB 장애 시 백업으로 읽기와 로컬 작성은 가능하고 게시 버튼은 비활성화된다.

## 관리자와 Google 로그인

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

일반 회원 Google 로그인은 Google Cloud의 웹 OAuth 클라이언트에서 승인된 원본을 https://winterliy.github.io 로, 리디렉션 URI를 https://ajpopxowvacbpeovkokm.supabase.co/auth/v1/callback 으로 등록한다. Supabase Auth의 Google 제공자에 Client ID와 Secret을 저장하고 URL 설정에 https://winterliy.github.io/OpenSpring/ 을 허용한다. 비밀 키는 저장소에 넣지 않는다. Google 동의 화면이 테스트 상태인 경우 테스트 사용자만 사용할 수 있다.


## 로그인 후 개인 도구와 운영 범위

메모, 캘린더와 Keep은 Supabase personal_items에 저장합니다. 본인만 조회, 수정, 삭제할 수 있고 종류별 최근 1,000개를 불러옵니다. Keep은 HTTPS 링크를 보관합니다. QR코드는 브라우저에서 생성하며 입력한 데이터는 서버로 보내지 않습니다. 로그인 카드의 최근 문서, 초안, 즐겨찾기와 구독 정보는 기존 기기 저장소 기준입니다. 공유 기기에서는 기록을 정리하세요.

문서 편집과 공개 게시판, 고객센터에 GitHub 계정이 필요하지 않습니다. 기존 Git 기록은 배포할 때 정적 데이터로 생성됩니다. 코드 배포와 미디어 원본은 아직 저장소를 사용합니다. 미디어를 Supabase Storage로 이전하려면 저장 용량 정책, 파일 검증, 접근 제어와 기존 URL 호환을 함께 마련해야 합니다.
