# OpenSpring

**nO Springs attached**

[검색](https://winterliy.github.io/OpenSpring/) · [Writer](https://winterliy.github.io/OpenSpring/#writer) · [시각화 예제](posts/visual.ispr)

## 기여하기

Writer에서 새 문서를 만들거나 기존 문서의 편집 제안을 선택합니다. 기존 문서 수정 시 원래 파일명을 유지해 주세요. 다운로드한 UTF-8 파일을 posts/ 아래에 추가하거나 교체하고 PR을 엽니다. 관리자가 검토하고 main에 병합하면 Pages에 배포됩니다. 토론은 GitHub Issues를 이용합니다.

메타데이터는 [예제](posts/openspring.ispr)처럼 한 줄씩 입력합니다. 제목은 고유해야 합니다. 메타데이터가 없으면 파일명을 사용합니다. 본문 문법은 [안내](posts/guide.ispr)를 참고하세요. 임의 스크립트, CSS, JSX는 지원하지 않습니다. 초안과 즐겨찾기는 해당 브라우저에만 보관됩니다.

## 개발

Node 24, Go, Rust, Google Chrome을 사용합니다. npm ci 후 npm run dev로 실행합니다. 문서가 변경되면 npm run catalog로 목록을 다시 만듭니다. npm run build 후 npm test로 프로덕션 결과를 검사합니다.

Rust가 문서 크기와 기본 문법을 검사하고 Go가 posts/와 Git 이력을 읽어 JSON을 만듭니다. TypeScript가 브라우저에서 검색과 렌더링을 담당합니다. 소규모 문서 모음을 위한 초기 버전으로 전체 문서를 한 번에 가져옵니다.

나무위키식 파일 표기는 `[[파일:photo.webp|width=320]]` 형태이며 파일은 public/images/에 둡니다. 관계도는 최근 문서 60개까지 표시합니다.

## 첨부와 발표

Writer의 사진·동영상·오디오·YouTube·외부 링크 버튼으로 HTTPS 주소를 입력합니다. 파일 선택, 드롭, 이미지 붙여넣기도 가능합니다. 여러 사진은 gallery 블록으로 묶입니다. 로컬 미리보기는 현재 탭의 임시 주소를 사용합니다. 파일은 .ispr에 포함되지 않으므로 원본을 public/media/에 같은 이름으로 추가해 함께 PR을 올리세요. 파일명 충돌과 공개해도 되는 자료인지 확인하세요.

photo, gallery, video, audio, youtube, link 코드 블록은 한 줄당 주소 | 설명 형식입니다. 외부 사이트는 프레임 정책에 따라 미리보기가 제한됩니다. 발표는 1·2단계 제목에서 화면을 분할합니다. 좌우 방향키와 Esc를 지원합니다. 인쇄는 브라우저의 PDF 저장 기능을 활용하세요.

## 둘러보기와 이력

검색 결과를 제목·본문·분류로 좁힐 수 있습니다. 키보드 / 로 검색창에 이동하고 ? 로 특수 기능을 엽니다. 최근 본 문서는 브라우저에 최대 30건을 저장하며 최근 본 문서 화면에서 삭제할 수 있습니다. 오른쪽 아래 설정 버튼은 본문 글자 크기를 순환합니다.

빌드 시 각 문서의 같은 경로에서 최근 30개 Git 버전을 public/revisions 아래에 생성합니다. 전체 이력 비교를 위해 GitHub Actions에서는 저장소 전체 이력을 가져옵니다. 문서 역사와 Writer의 변경 비교는 줄 단위입니다. 이동·삭제 이력과 전체 변경은 GitHub에서 확인하세요. 토론 및 편집 요청은 Issues와 PR을 이용합니다.

.ispr은 나무마크 일부와 Markdown을 조합한 문법입니다. 중첩 문법 전체를 지원하지 않으며 Markdown의 ## 제목과 충돌하는 주석은 ##바로쓰기 형식만 처리합니다. 본문 예시는 posts/tables.ispr, posts/dates.ispr, posts/links.ispr에서 확인할 수 있습니다.

## 생활 서비스와 고객센터

홈에서 날씨, 세계 시계, 계산기, 단위 변환과 고객센터를 열 수 있습니다. 날씨는 [Open-Meteo](https://open-meteo.com/)의 비상업용 공개 예보 API를 사용합니다. 홈을 열면 선택한 도시의 대표 좌표를 보내며 기기 위치 권한은 요청하지 않습니다. 선택 도시는 브라우저에 저장하고 예보는 탭에서 10분 동안 재사용합니다. 상업 운영으로 전환할 때는 API 이용 조건을 재검토하세요.

고객센터의 문의 유형을 선택하면 GitHub Issues 작성 화면으로 이동합니다. 로그인 후 직접 제출한 내용은 공개되므로 비밀번호나 개인정보를 포함하지 마세요.
