# Phase 0 기준 점검

기준 커밋 `8e9c152`의 추적 파일 105개를 [소유권 표](OWNERSHIP.md)로 분류했다. 로컬 코드 그래프에서 wiki.parse, search.searchSetup, login.loginDialog 진입점을 확인하고 소스와 테스트를 대조했다. 그래프에서 제외된 SVG 6개는 파일 목록으로 확인했다. 이 점검은 운영 데이터 전수 검사나 서비스별 기능 완성 인증을 의미하지 않는다.

- [편집·작업공간 10개 영역](audit-editor.md)
- [포털·계정 10개 영역](audit-portal.md)
- [이전 작업 목록과 당시 완료 기록](baseline.md)

| 담당 | 근거와 현재 범위 | 후속 검증 |
| --- | --- | --- |
| G | scripts/crawl.mjs는 12개 시작 주소마다 한 번에 최대 40개 URL을 확인한다. robots와 noindex를 처리하고 제목·주소·140자 요약을 저장한다. | 본문 수집 정책·중복·삭제 추적 |
| H | scripts/index-web.mjs와 bulk.ts는 제목·도메인을 분할한다. | 대규모 본문 색인과 장애 복구는 별도 검증 |
| I | relevance.ts와 search.ts에서 제목 충돌과 반복 질의 연산자 간 간섭을 재현했다. | OS-I-001 회귀 테스트 |
| J | search.ts는 논문·도서·백과 등의 자료를 조회한다. 네이버·Google은 외부 링크이며 youtube.ts는 문서 영상과 선택적 API 연결을 제공한다. | 키와 호출 정책 필요 |
| K | answers.ts의 검색 임베드와 topics.ts의 1분 갱신 순위를 확인했다. | 실사용 동의 철회와 만료 경계 |
| Y | index.html의 헤더 다음에 main이 있다. | 키보드 이동, 오프라인 개인정보 제외 |
| Z | test.mjs와 scripts의 Chrome 검사는 모의 인증을 포함한다. | 다른 브라우저와 성능 비교 |
| AA | media.ts와 wiki_media 마이그레이션에 첨부 경로가 있다. | 파일 버전과 중복·고아 파일 처리 |
| AB | blocks.ts의 토스트는 화면 피드백이다. | 지속적인 알림함과 브라우저 푸시 |
| AD | members.ts 계정 백업과 GitHub Actions 빌드는 운영 DB 전체 복구와 범위가 다르다. | 격리 복원 훈련 |
| AE | hub.ts와 catalog.ts에 개발자센터 진입점이 있다. | 공개 API·SDK 계약 검증 |
| AF | index.html은 한국어이며 화면 문구가 여러 TS 파일에 분산된다. | 언어별 자원과 대체 처리 |
| AG | 기존 scripts/relevance-test.mjs는 조사와 역링크를 검사한다. | 모호한 별칭과 색인 경계 사례 확대 |
| AH | public/brand에 두 로고의 밝은·어두운 테마와 아이콘이 있다. | 전체 페이지 일관성 |
| AI | projects.ts와 repositories.json이 프로젝트 소개의 근거다. | 공개 저장소 최신 목록 및 인물·법인 주장 대조 |
| AJ | catalog.ts가 Workspace 공개 경로를 탐색하고 NARU로 연결한다. | 외부 페이지 가용성과 서비스 연결 확인 |

PR #12에서 조사와 역링크 정렬 및 출처별 재시도, #13에서 이메일 선인증을 배포했다. 상세 외부 설정과 제약은 [결정 사항](DECISIONS.md)과 [기존 작업 기록](baseline.md)에 보존한다.
