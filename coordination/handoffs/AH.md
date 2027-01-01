# AH · 디자인 시스템


## OS-AH-001 · OS-AH-002 · OS-AH-003 · REVIEW

- 작업 경로 `~/OpenSpring-forks/AH` · 브랜치 `fork/AH` · 기준 `8abaec8` (MAIN 제공 기준). 하위 검토 ID `/root/ahreview`. 하위는 읽기 전용으로 SVG 6개의 XML·외부 참조·테마별 viewBox를 확인하고 모바일 저장 문서 선택자 불일치와 다크 로고 중복 가능성을 지적했다.
- `portal.css`에서 365px 이하의 고객센터·저장 문서 바로가기를 숨겼다. 고객센터는 전체서비스, 저장 문서는 기존 즐겨찾기 경로를 이용한다. 명령·설정·계정 버튼의 폭과 키보드 표시를 보호하고 긴 프로필 행의 줄바꿈을 허용했다.
- 전체서비스는 양쪽 테마에서 흰색 필터를 사용하므로 헤더 다크 SVG 교체를 생략한다. 모의 CSS에서 전체서비스 다크 로고 선택 1건 → 0건, 별도 파일 원본 5,248바이트를 참조하지 않는다. 브라우저 캐시·압축을 반영한 실제 전송량은 측정하지 않았다. 일반 화면과 Writer의 두 로고는 유지한다.
- `shell.ts`는 생성한 탭과 제목 참조를 재사용한다. 렌더당 선택자 조회 3회 → 0회. 같은 호스트에 섹션 추가 시 기존 제목을 잘못 반환하지 않으며 넘칠 때만 탭 위치를 계산한다. 담당 파일에 GitHub 런타임 호출과 외부 데이터 조회는 전후 모두 없다.
- `node modules/AH/check.mjs` 통과. Node 24 모의 DOM 101회, 로고 쌍, 카페·블로그·INAZINA Workspace 이름 확인. `node modules/AH/layout.mjs` 통과. 로컬 Chrome 모의 화면에서 기존 규칙으로 320px 홈 헤더와 계정 버튼 넘침을 재현했고 변경 후 320·365·366·390·430·768·1280px의 홈·전체서비스 및 밝음·어두움 조합을 확인했다. macOS 외에서는 CHROME_BIN 지정 필요.
- Chrome 최초 샌드박스 실행 실패 및 단일 창 테스트 시간 초과 후, 너비별 iframe을 한 번에 검사하는 방법으로 통과했다. `git diff --check` 통과. 독립 작업 공간에 node_modules가 없어 전체 앱 빌드와 로그인 실데이터, 실제 기기 검증은 MAIN에 요청한다. INAZINA 사이트 자체 디자인과 실제 네트워크 전송은 검증하지 않았다.
- 추가 변경 경로는 두 검사 파일과 이 인계서뿐이다. DB 변경 없음. 복구 시 MAIN이 해당 UI 변경만 되돌린다. 스테이징·커밋·푸시·배포 없음.

## ROUND2

- 담당 AH · fork/AH · MAIN 검토 대기. 신규 하위 /root/logos, /root/tabs, /root/labels 세 명이 각각 로고 검사, 탭 키보드 구현, 명칭 검사를 맡았다. 네 번째 review2는 동시 실행 한도에 걸려 AH가 직접 모바일 예외를 처리했다.
- OS-AH-001 · portal.css에서 실제 로고 비율을 미리 확보하고 전체서비스 테마별 배경과 흰색 로고 대비를 조정했다. modules/AH/brand-test.mjs로 양쪽 테마의 도형, 접근성 이름, 사용 위치 및 파비콘 전환 규칙 3건 통과.
- OS-AH-002 · shell.ts의 탭에 좌우 순환, RTL, Home·End 포커스 이동을 추가했다. 수정키·IME 조합·Enter는 기존 동작을 유지한다. portal.css에서 전체서비스 검색칸을 좁은 화면에서 별도 행에 배치하고 긴 메뉴명과 계정 버튼 줄바꿈, 키보드 초점을 개선했다. modules/AH/check.mjs 모의 DOM과 키보드 검사 통과. 기존 대비 셸 선택자 조회 3회에서 0회 유지, 신규 외부 요청 없음.
- OS-AH-003 · INAZINA Workspace의 긴 표기와 보조 명칭을 위한 공통 메뉴 스타일을 반영했다. modules/AH/labels-test.mjs에서 카탈로그 43개 경로와 별칭 8개 및 범용·고유 명칭 검사 통과. 외부 INAZINA 사이트와의 시각적 일치 여부는 미검증.
- 검증 명령은 node modules/AH/brand-test.mjs, node modules/AH/check.mjs, node modules/AH/labels-test.mjs, node --check modules/AH/layout.mjs, git diff --check. 모두 통과. 기존 layout.mjs의 일반 Chrome 실행 코드를 제거했다. ROUND2 브라우저 실행 없음. 실제 화면·전송량·통합 빌드는 미검증이다.
- MAIN은 저장소 루트에서 modules/AH/layout.mjs의 checkLayout(page)에 별도 Playwright 전용 Chromium headless 빈 페이지를 전달해 7종 모의 너비를 검증한다. 실제 앱에서 명령·설정·로그인 카드·서비스 이동과 로고 요청도 확인한다. 담당 외 catalog.ts의 Workspace 주소 탐색은 AJ에 자동 GitHub 요청 제거 확인 요청. DB·라우터 변경 없음.

## ROUND2-4

독립 검토자 `/root/ah_round2_4`가 다크 로고 상대 경로와 테스트의 data 전용 CSP 충돌을 확인했다. 기존 URL 문자열 검사만으로 로드 실패를 놓칠 수 있었다. `modules/AH/layout.mjs`에서 로컬 SVG 4개를 모듈 기준으로 읽어 data URI로 삽입하고 MAIN의 첫 화면 검사에서 Image.decode() 성공을 요구하도록 수정했다. Node 모의 페이지로 너비 7종의 입력 구성과 SVG 4개의 Base64 복원을 확인했다. 브라우저는 실행하지 않아 실제 이미지 디코딩과 레이아웃 확인은 MAIN에 남는다. 운영 코드·DB 변경 없음.
