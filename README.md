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
