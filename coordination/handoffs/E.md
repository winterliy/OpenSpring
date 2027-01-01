# E · 문서 미디어


## OS-E-002 · REVIEW

- 작업 경로 `OpenSpring-forks/E` · `fork/E` · 기준 8abaec8 (MAIN 제공)
- 독립 검토자 `/root/media_review`가 기존 코드를 오프라인 DOM으로 검사했다. 종류별 동일 URL 2개 기준 이미지 2개는 기본 로딩, 영상·오디오 4개는 metadata 상태에서 src가 지정됐다. 임베드는 클릭 전 0건이었다.
- `media.ts`는 블록 안에서 URL과 설명이 모두 같은 항목을 한 번만 표시한다. 이미지 lazy와 비동기 디코딩, 영상·오디오 preload none을 src보다 먼저 설정한다. 로드 오류 시 원본 링크를 제공한다. 설명이 다른 중복은 보존한다.
- `addons.ts`의 QR 예시 주소를 현재 배포 경로로 바꿨다. 기존 GitHub 주소는 예시 문자열이었으며 두 파일에서 GitHub 런타임 API 호출은 발견되지 않았다.
- `node modules/E/media-test.mjs` 및 `git diff --check` 통과. 동일 항목 쌍은 종류별 1개씩, 설명 변경 사례 추가 시 종류별 2개씩이다. 미리보기 오류·원본 링크·스크립트 주소 거부와 임베드 사전 로드 0건을 확인했다.
- 실제 브라우저 전송 바이트와 네트워크 요청 수는 미측정이다. 로컬 의존성이 없어 MAIN에서 빌드와 브라우저 회귀 검사를 요청한다. 업로드 파일 중복 검사는 AA 협의 대상이다. DB 변경 없음. OS-E-001 및 OS-E-003은 후속 작업이며 PPTX는 C 담당 파일과 협의가 필요하다.

## ROUND2

fork/E · REVIEW · 하위 /root/pptx, /root/print, /root/review2. 네 번째 생성은 동시 한도로 실패해 E가 직접 통합했다. 이전 인계의 개인 경로만 상대 표기로 바꿨다.

- OS-E-001 · media.ts의 Writer 시각 블록 편집에서 기존 Mermaid·chart/graph·math/formula·shape 코드 블록을 선택하고 원문을 수정·재개한다. modules/E/editor.ts와 visual.ts가 변경 충돌과 차트 데이터·도형 범위를 검사한다. addons.ts가 shape의 사각형·타원·선을 SVG로 렌더링한다. 기존 래스터 그리기의 도형 역변환은 지원하지 않는다.
- OS-E-002 · media.ts의 Google Slides 임베드 URL에서 presentation 경로와 문서 ID를 보존했다. modules/E/media-test.mjs에 잘못된 주소·중복·실패 링크와 임베드 사례를 추가했다.
- OS-E-003 · Writer의 PPTX 레이아웃 편집은 modules/E/pptx.ts를 열어 슬라이드 파일 순으로 DrawingML 텍스트를 편집하고 나머지 패키지 파트를 유지한다. 도형 배치 변경이나 텍스트 넘침 보정은 하지 않는다. 발표 메뉴의 modules/E/print.ts는 A4 문서·가로 슬라이드 인쇄와 인쇄창 PDF 저장을 제공한다. 긴 슬라이드는 여러 장이 될 수 있다.
- 도구는 필요 시 동적 로딩한다. 추가 API·DB·GitHub 호출 없음. node modules/E/media-test.mjs 및 node modules/E/visual-test.mjs 통과. 하위 담당의 잘못된 PPTX 3종 거부 검사와 인쇄 규칙 검사 통과. 브라우저 실행 없음.
- MAIN은 두 루트 파일과 modules/E 전체를 함께 반영하고, 전용 headless Chromium에서 블록 재편집 후 렌더링·실제 PPTX 재저장과 재개방·인쇄 페이지 경계와 취소 후 복구를 확인한다. 운영 변경 없음.

## ROUND2-4

- 독립 검토 ID `/root/round2_fourth`. 읽기 전용 정적 검토에서 wiki.ts의 코드 클래스·addon 호출과 rich.ts의 분기를 거쳐 addons.ts에서 정제 후 shape SVG가 생성됨을 확인했다. 전달 차단 없음.
- E가 별도로 빈 블록의 닫는 울타리가 들여쓰기된 경우 첫 편집 시 본문과 울타리가 붙는 오류를 수정했다. modules/E/visual.ts에서 닫는 행 위치를 기준으로 개행 필요 여부를 판정하고 modules/E/editor.ts에 반영했다.
- node modules/E/visual-test.mjs의 들여쓰기 유무별 재개방 회귀 검사와 node modules/E/media-test.mjs, git diff --check 통과. 브라우저는 실행하지 않았다.
