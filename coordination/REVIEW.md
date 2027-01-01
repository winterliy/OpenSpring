# PR 17 통합 리뷰 결과

후속 변경은 [검색·탈퇴·알림 적용 범위](SEARCH-ACCOUNT.md)에 기록했다.

이전 완료 항목 11건은 [기존 기록](ROUND2.md)을 참고한다. 아래 91건은 인계서와 현재 구현 및 검사 결과를 대조했다. DONE은 각 행의 검증 범위를 뜻한다. 모의 응답은 실제 외부 계정이나 기기 검증과 구별했다.

## 데이터 출처

한국어 위키백과의 검색 문서가 인용한 링크만 사용한다. 검색 제공사의 결과로 집계하지 않는다. 세계은행 지표는 [이용 조건](https://www.worldbank.org/ext/en/legal/terms-conditions/datasets)과 [시가총액](https://data.worldbank.org/indicator/CM.MKT.LCAP.GD.ZS), [대출금리](https://data.worldbank.org/indicator/FR.INR.LEND), [도시 토지 면적](https://data.worldbank.org/indicator/AG.LND.TOTL.UR.K2)에서 개별 이용 조건을 확인했다. 연간 값을 소수 셋째 자리까지 반올림했다. 2027년 7월 1일 이후에는 이용 조건을 다시 확인해야 한다.

## FALLBACK

| ID | 완료 기준 | 근거와 범위 |
| --- | --- | --- |
| OS-J-002 | YouTube API 영상 검색과 페이지 토큰 실제 검증 | 문서 내 영상과 한국어 위키백과가 인용한 YouTube 링크를 제공한다. BTS 질의에서 영상 14개를 확인했다. 상위 문서 5건의 외부 링크 최대 100개를 조회해 10개씩 표시한다. YouTube 전체 검색과 실제 API 토큰 검사는 남았다. |
| OS-J-003 | 네이버 인증·사용자별 호출 한도와 Google 엔진 설정 | 자체 웹 색인과 한국어 위키백과가 인용한 외부 사이트를 제공한다. 네이버·Google 원본 순위와 인증된 호출량은 검증하지 못했다. |
| OS-V-003 | 항공·선박·기차·버스 운행 정보 실제 제공 범위 확인 | 항공·기차·버스·여객선은 기기에서 운송사 CSV를 조회한다. 열 순서는 mode,from,to,date,departure,arrival,name이다. modules/V/timetable-test.mjs에서 4개 수단을 검사했다. 실시간 운행편 수집은 별도다. |
| OS-W-002 | 증권·은행·대출·부동산 데이터 이용 조건 검증 | 세계은행의 한국 상장기업 시가총액/GDP, 대출금리, 도시 토지 면적을 표시한다. 개별 자료별 CC BY 4.0과 출처를 확인했다. 증권 종목별 가격·대출상품·실거래가를 제공하지 않는다. |
| OS-AB-002 | 브라우저 푸시 등록·철회와 발송 환경 검증 | 알림센터를 열고 수신에 동의한 동안 1분마다 구독 주제를 확인한다. 화면을 닫은 뒤의 서버 푸시 발송은 제공하지 않는다. |

## PARTIAL

| ID | 완료 기준 | 근거와 범위 |
| --- | --- | --- |
| OS-Y-002 | 모바일·고대비·스크린리더 점검 | 390px 강제색 및 접근성 속성을 검사했다. 실제 화면 낭독기 청취는 미측정이다. |
| OS-Y-003 | PWA 설치·오프라인 지원과 개인 정보 캐시 제외 | 실제 Chromium 서비스 워커로 정적 셸 재접속과 캐시 출처를 확인했다. 실기기 설치 검증은 남아 있다. 회원 데이터와 문서 본문은 오프라인 저장 대상에서 제외한다. |
| OS-AC-003 | 개인정보센터·약관·계정 삭제·내보내기 점검 | 계정 정보 내보내기와 탈퇴 요청·취소 코드를 점검했다. 격리 DB에서 두 계정 간 요청 격리와 취소를 검증했으며 운영 권한 검사를 통과했다. 실제 계정 삭제는 별도 운영 절차다. |

## DONE

| ID | 완료 기준 | 근거와 범위 |
| --- | --- | --- |
| OS-B-001 | 서로 다른 줄 병합과 같은 줄 충돌을 실제 저장까지 검증 | 격리 PostgreSQL에 실제 Writer 패치를 저장했다. 다른 줄 자동 병합과 같은 줄 충돌 해결 후 판을 비교했다. scripts/revision-db-test.sh |
| OS-B-002 | 이동·삭제·복원 후 이전 판과 넘겨주기 유지 | scripts/revision-db-test.sh에서 이동·삭제·복원 후 과거 판과 넘겨주기를 검증했다. |
| OS-C-001 | 블록 단위 이동과 실행 취소 후 원문 보존 | modules/C/round2-test.mjs에서 중첩 접기 이동 2회와 실행 취소 후 원문 바이트를 대조했다. |
| OS-C-002 | 선택 영역 밖까지 시각 편집 및 .ispr 왕복 | modules/C/browser.mjs의 시각 편집 및 round2-test.mjs의 미변경 UTF-8 .ispr 왕복 검사를 확인했다. 변경된 Markdown 서식은 정규화될 수 있다. |
| OS-C-003 | 문법 자동완성·오류 위치·수정 제안 | authoring.ts에 자동완성·진단을 연결했고 modules/C/review.mjs와 browser.mjs에서 닫기 제안과 위치를 검사했다. |
| OS-D-002 | 접기·탭·목차·콜아웃·인용·배지·다단·진행률을 모바일에서 검증 | modules/D/mobile-test.mjs의 320·390·760px 검사와 scripts/review-test.mjs의 실제 문서 목차 클릭 및 스크롤 검사를 통과했다. |
| OS-E-001 | Mermaid·차트·수식·도형 편집 후 다시 열기 | media.ts의 블록 편집기와 modules/E/visual-test.mjs에서 다이어그램·차트·수식·도형 재열기와 경계 처리를 확인했다. |
| OS-E-002 | 이미지·영상·링크 삽입과 임베드 실패 시 원문 제공 | modules/E/media-test.mjs에서 중복 주소, 미디어 오류 시 원문 링크, 외부 프레임 실패 처리를 검사했다. |
| OS-E-003 | PPTX 레이아웃 왕복과 PDF·인쇄 페이지 검증 | scripts/review-test.mjs에서 두 슬라이드의 PPTX를 수정하고 위치·크기 및 나머지 패키지 파일을 대조했다. 발표 모드 PDF 페이지 분리를 확인했다. |
| OS-F-001 | 언어별 입력·인자·다중 테스트·파일 결과 비교 | modules/F/browser-test.mjs·sql-test.mjs에서 JS 인자·파일 비교, Python 요청 병합, SQL 매개변수 및 반복 실행을 검사했다. 원격 컴파일러 인자는 제외한다. |
| OS-F-002 | 다중 파일과 의존성 고정 후 재실행 | modules/F/suite.ts와 suite-test.mjs에서 로컬 보조 파일 순서 및 런타임 버전을 검사하고 browser-test.mjs에서 프로젝트를 재실행했다. 외부 패키지 설치 기능은 없다. |
| OS-F-003 | HTML·CSS·React 격리와 실행 중단·시간 제한 검증 | modules/F/review-test.mjs와 browser-test.mjs에서 미리보기 샌드박스, React 취소, 워커 중지와 시간 제한을 확인했다. |
| OS-G-001 | robots·noindex·제외 요청 및 재시도 정책 테스트 | modules/G/crawler.test.mjs 및 edge.test.mjs에서 robots·noindex·제외 경로·재시도 기한과 장애 시 이전 행 유지를 검사했다. |
| OS-G-002 | 변경분 재수집·중복 URL 병합 | scripts/crawl.mjs와 modules/G/dedupe.test.mjs에서 변경분 재검사와 동일 출처 URL 중복 정리를 확인했다. |
| OS-G-003 | 허용 사이트 본문 수집 범위와 비용 추적 | Go 문서의 robots와 시작 페이지를 요청해 전송량 추정 입력 47,897바이트, 캐시 본문 1,200바이트를 측정했다. 공개 허용 목록이 비어 있어 본문 공개 0건이다. 비용 단가는 설정값이며 청구액으로 간주하지 않는다. |
| OS-H-001 | 본문과 제목 색인을 분리해 출처별 건수 측정 | modules/H/body-test.mjs와 snapshot-test.mjs에서 제목 및 본문 분리 검색과 출처별 건수를 검사했다. 모의 본문은 8200건이다. |
| OS-H-002 | 색인 교체 실패 시 직전 판 복구 | modules/H/snapshot.mjs와 snapshot-test.mjs에서 실패 시 이전 목록 유지 및 복구를 확인했다. 이전 파일이 있는 작업 공간에서만 복구할 수 있다. |
| OS-H-003 | 대규모 색인 페이지 경계와 지연 측정 | modules/H/bench.mjs의 가상 100만 건 색인 검사에서 4건 요청과 모의 503 복구를 확인했다. 지연은 모의 환경 기준이다. |
| OS-I-002 | 오타·초성·한영·유의어와 관련도 평가 | modules/I/keyboard-test.mjs와 ranking-test.mjs에서 초성·한영 자판·유의어·오타 대조 사례를 검사했다. |
| OS-I-003 | 일치 제목 우선순위와 역링크 가중치 비교 | modules/I/order-test.mjs와 ranking-test.mjs에서 정확한 제목 우선 및 역링크 가산점 상한 12점을 검사했다. |
| OS-J-001 | 문서 영상·유튜브 바로가기·키 누락 시 안내 검증 | modules/J/video-test.mjs와 test.mjs에서 문서 영상과 주소, API 키가 없을 때의 안내를 검사했다. |
| OS-J-004 | 논문·통계·뉴스·이미지 결과별 재시도와 중복 제거 | search.ts와 modules/J/extra-test.mjs 및 discovery-test.mjs에서 외부 자료 실패 재시도와 중복 처리, 다음 페이지를 검사했다. |
| OS-K-001 | 계산기·세계시계·단위변환·날씨의 첫 화면 카드 유지 | modules/K/cards-test.mjs에서 계산기·세계시계·단위변환·날씨 카드의 통합검색 노출 조건을 확인했다. |
| OS-K-002 | 실검 동의 철회·3인 기준·시간 만료 검증 | modules/K/topics-test.mjs와 ranking-test.mjs에서 동의 철회, 회원 3명 중복 배제와 1시간 경계를 고정 시각으로 검사했다. |
| OS-K-003 | 자동완성·탭·검색 기록 삭제와 내외부 결과 혼합·다음 페이지 확인 | modules/K/suggest-test.mjs와 paging-test.mjs에서 검색 기록 개별·전체 삭제, 한글 조합, 혼합 순서 및 다음 페이지 링크를 확인했다. |
| OS-L-001 | 관계형 필드와 롤업을 원본 수정 시 재계산 | modules/L/independent-test.mjs와 browser-test.mjs에서 관계 필드 중복 제거와 원본 행 수정 후 연쇄 롤업 결과를 대조했다. |
| OS-L-002 | 필터·그룹·정렬·수식 순환 참조 검증 | modules/L/round2-test.mjs와 independent-test.mjs에서 필터·정렬 후 행 식별, 그룹, 순환 수식 오류 전파를 검사했다. |
| OS-L-003 | 칸반·갤러리·타임라인에서 같은 행 편집 | modules/L/browser-test.mjs에서 표·칸반·갤러리·타임라인 간 편집 동기화와 내보내기를 확인했다. |
| OS-M-001 | 링크 그래프와 무한 캔버스 위치 저장 | modules/M/canvas.ts의 저장 경로와 scripts/review-test.mjs에서 확대·오프셋 저장 후 재접속한 화면의 변환을 대조했다. |
| OS-M-002 | 블록 참조와 동기화 블록 삭제 처리 | workspace.ts에 동기화 해제 및 참조 삭제가 연결됐고 modules/M/check.mjs에서 문단 참조와 제거 후 원본 보존을 검사했다. |
| OS-M-003 | Obsidian·Notion의 Markdown·CSV 가져오기 검증 | modules/M/check.mjs에서 Markdown 가져오기 및 UTF-8 CSV 인용 필드·줄바꿈·스냅샷을 확인했다. 도구별 독점 형식은 제외한다. |
| OS-N-001 | 공동 초안 공유 해제 후 저장 거부 | scripts/revision-db-test.sh에서 실제 공유 해제 후 쓰기 거부를 확인했다. |
| OS-N-002 | 선택 문장 의견과 수정 제안 상태 추적 | members.ts에 검토 패널을 연결했고 modules/N/check.mjs에서 선택 문장 제안의 검토 중 및 반영 상태 전이를 확인했다. |
| OS-N-003 | 템플릿·자동화·플러그인 권한 및 실패 복구 | modules/N/recipes.ts와 check.mjs에서 내장 양식의 명시적 동의·충돌·롤백과 허용되지 않은 스크립트 거부를 검사했다. 임의 외부 코드 실행은 제외한다. |
| OS-O-001 | 캘린더 반복 일정·할 일·공유 취소 | my.ts 반복 일정·할 일과 modules/O/sharing.ts의 공유 사본 취소 연결. 이미 내려받은 사본은 남는다. |
| OS-O-002 | 메모·다이어리 동기화와 검색 | my.ts 검색과 modules/O/sync.test.mjs에서 같은 계정의 탭 변경 병합 및 편집 중 갱신 연기를 확인했다. |
| OS-O-003 | 1,000건 초과 시 캘린더·가계부 합계 누락 검증 | modules/O/page.test.mjs에서 1,001건과 서버별 페이지 제한, 중복·부분 합계 방지를 확인했다. |
| OS-O-004 | 가계부 예산·기간 통계와 여행 수첩 저장 | my.ts 기간 합계·기기 예산과 planner.ts 여행 수첩 저장 및 계정 전환 방지를 확인했다. |
| OS-P-001 | 카페 가입 승인·등급·운영진 권한 | modules/P/db-test.sql과 panel.ts에서 가입 승인·운영진 권한·차단 회원 제한을 확인했다. |
| OS-P-002 | 블로그 이웃·구독·스킨·예약 발행 | community.sql의 스킨·맞구독·예약 큐를 확인하고 forum.ts에서 space_topics의 발행 시각으로 목록을 정렬하도록 연결했다. |
| OS-P-003 | 게시판 공개 범위와 삭제 권한 검증 | modules/P/db-test.sql에서 예약 전 비공개와 익명·소유자 직접 삭제 거부를 확인했다. |
| OS-Q-001 | 내부 메일 첨부·읽음·폴더 권한 검증 | inbox-test.mjs와 q_mailbox에서 12KiB 텍스트 첨부, 읽음·보관의 수신자 제한을 확인했다. |
| OS-Q-003 | 주소록 그룹과 가져오기 중복 처리 | modules/Q/contacts.ts와 q_import_contacts에서 그룹·입력 중복 제거와 계정별 가져오기 잠금을 확인했다. |
| OS-R-001 | Q&A 채택·전문가 평판과 내부 용어·지식백과 연결 | publish.ts의 채택 변경과 modules/R/knowledge-test.mjs의 평판·내부 용어 연결을 확인했다. |
| OS-R-002 | 폼 분기와 응답 통계 권한 | modules/R/forms-test.mjs에서 다중 선행 분기·숨은 응답 제외·작성자 및 본인별 결과 범위를 확인했다. |
| OS-R-003 | 교육 진도·시험·수료 및 고객센터 문의 답변 | education-test.mjs의 기기별 자가시험·수료와 support-test.mjs의 관리자 답변 표시를 확인했다. |
| OS-S-001 | 채널·구독·추천·재생목록 저장 | modules/S/shelf.ts에서 구독·추천·목록을 관리하며 round2-test.mjs에서 최근 100건 밖의 저장 항목도 확인했다. |
| OS-S-002 | 숏폼 세로 피드와 반응 기록 | modules/S/shelf-test.mjs에서 세로 피드와 단일 재생기 정리 및 계정별 반응 저장을 확인했다. |
| OS-S-003 | 라이브 예약·관리·채팅에서 실제 송출 차단 검증 | 작성자 기기 일정·회원 댓글은 허용하고 limits.ts와 운영 DB 정책에서 실제 송출을 차단한다. |
| OS-T-001 | 웹툰·웹소설 회차 발행과 이어보기 | publish.ts 공개 작품명·회차와 계정별 기기 진도·리뷰를 연결했다. public-episodes-test.mjs에서 장르·게시물 분리와 제목 변경 후 진도 유지를 확인했다. |
| OS-T-002 | 도서 검색·서재·독서 기록·리뷰 검증 | modules/T/search-test.mjs와 shelf.ts에서 ISBN·도서 검색 응답과 계정별 기기 서재·진도·리뷰를 확인했다. |
| OS-U-001 | 쇼핑 옵션·재고와 중고 판매자 관리 | publish.ts의 상품 상세에 stockPanel을 연결하고 commerce.test.mjs에서 판매자 권한과 옵션·재고 검증을 확인했다. |
| OS-U-002 | 광고 성과와 멤버십 등급·혜택 | modules/U/ads.ts의 기기별 성과와 entry.ts의 공개 편집 수 기반 등급·배지 선택을 확인했다. |
| OS-U-003 | 기부 캠페인과 외부 결제 구조에서 금전 처리 차단 | modules/U/donate.ts는 기기별 계획만 저장하고 commerce.test.mjs에서 결제 거부를 확인했다. |
| OS-V-001 | 지도·장소·음식·경로 검색 | places.ts와 lookup-test.mjs에서 음식점 필터·좌표 검증·경로 링크와 반복 조회 캐시를 확인했다. |
| OS-V-002 | 여행·숙박·티켓·찜에서 예매 차단 검증 | modules/V/wishes.ts의 탭별 찜·비교와 checkout-test.mjs의 예매 차단을 확인했다. |
| OS-W-001 | 뉴스 분야별 출처와 갱신 시각 표시 | publish.ts에서 뉴스 목록의 출처와 갱신 시각을 setNewsRows로 연결하고 modules/W/test.mjs에서 분야·시각 표시를 확인했다. |
| OS-W-003 | 번역기 언어별 실패 및 원문 보존 | hub.ts에 translationPanel을 연결하고 modules/W/test.mjs에서 입력 변경 취소·실패 시 원문 유지·언어 조합 처리를 확인했다. |
| OS-X-002 | 차단·그룹 ACL과 토론 중재·종료 검증 | 격리 DB에서 그룹 외 문서 쓰기 차단을 확인하고 moderation-test.mjs에서 토론 종료·재개와 차단 호출 계약을 검사했다. |
| OS-X-003 | 문서 훼손 감지·복구·감사 로그 점검 | wiki_damage의 관리자 전용 탐지·복원과 감사 기록 삽입을 대조했다. 격리 DB 복원은 기존 판을 유지하고 새 판을 생성했다. |
| OS-Z-001 | 핵심 흐름별 회귀 검사 및 브라우저 차이 기록 | Playwright 전용 헤드리스 Chromium으로 핵심 흐름을 검사한다. matrix.mjs에서 다른 브라우저는 정책상 미측정으로 구분한다. |
| OS-Z-002 | 성능 기준·실패 재현 절차와 기능 문서 검증 | modules/Z의 perf·report·docs 검사와 README의 전송량 기준 및 실패 재현 절차를 대조했다. |
| OS-AA-001 | 첨부파일 버전·중복·삭제 후 참조 추적 | media.ts의 첨부 이력에서 브라우저·계정별 버전과 현재 초안 및 요청 시 불러온 이전 판의 참조를 표시한다. 공개 파일을 보존하고 목록에서만 삭제한다. modules/AA 모듈 14건과 TypeScript 검사 통과. |
| OS-AA-002 | 스토리지 용량·읽기 권한과 미리보기 검사 | modules/AA/preview.test.mjs와 writer.test.mjs에서 형식·권한·파일 수를 검사하고 20270101151849 마이그레이션에서 본인 용량 조회를 제한한다. 첨부 주소는 공개다. |
| OS-AB-001 | 통합 알림함의 구독·읽음·수신 거부 | modules/AB/panel.mjs와 feed-test.mjs에서 브라우저별 구독·개별 및 일괄 읽음·전체 수신 거부를 다룬다. 기기 간 동기화는 포함하지 않는다. |
| OS-AC-001 | 이메일 선인증·복구와 관리자 전용 경로 회귀 검사 | scripts/member-test.mjs의 모의 인증으로 이메일 선인증·복구·관리자 로그인과 가입 메뉴 분리를 검증한다. |
| OS-AC-002 | 기기별 로그인 기록과 세션 해제·2단계 인증 | account.ts와 modules/AC/protection.ts에서 본인 기기 및 다른 세션 종료를 연결한다. login-test.mjs는 모의 TOTP 성공·재시도·취소를 검사한다. 실제 기기별 동작은 별도 확인 대상이다. |
| OS-AD-001 | 격리 환경에서 백업 복원 및 건수 대조 | modules/AD/drill.test.mjs·pack.test.mjs에서 격리된 합성 문서 사본을 복원하고 건수와 무결성을 대조한다. 운영 DB 복원은 범위 밖이다. |
| OS-AD-002 | 로그 비식별화·장애 경보·복구 절차 작성 | modules/AD/README.md의 장애별 복구 절차와 alerts.test.mjs·monitor.test.mjs의 비식별 경보 검사를 확인했다. |
| OS-AE-001 | 공개 API 읽기 범위와 호출량 정책 정의 | modules/AE/README.md·sdk.mjs에서 공개 wiki_current 읽기와 SDK 객체당 60초 60회 한도를 정의한다. 서버 강제 제한은 없다. |
| OS-AE-002 | SDK 예제·버전별 호환성과 오류 문서 검증 | modules/AE/example.test.mjs·contract.test.mjs에서 SDK 1.x 예제와 미지원 주 버전 거절, 오류 문서 대응을 검사한다. 배포 예제는 기본 모의 데이터다. |
| OS-AF-001 | 언어 선택·누락 문자열 대체 | modules/AF/entry.ts와 preferences-test.mjs에서 언어 선택·저장·누락 문구 대체를 다룬다. 번역 범위는 언어 설정 패널이다. |
| OS-AF-002 | 날짜·시간대·통화·숫자 형식 테스트 | modules/AF/test.mjs와 amount-test.mjs에서 시간대별 날짜·시각 및 통화·숫자 형식을 비교한다. |
| OS-AG-002 | 스팸·중복과 순위 품질 지표 비교 | search.ts의 webPage 연결과 modules/AG/metrics.test.mjs·quality.test.mjs에서 한국어·영어 표본의 스팸·중복 순위 감점과 품질을 비교한다. |
| OS-AH-001 | OpenSpring·Spring Writer 로고와 밝은·어두운 테마 검증 | modules/AH/brand-test.mjs·check.mjs에서 두 로고의 테마별 SVG 크기·경로와 Writer 전환을 검사한다. |
| OS-AH-002 | 통합 포털 헤더·명령·설정·회원 카드·전체서비스 반응형 검증 | modules/AH/layout.mjs를 Playwright 전용 Chromium에서 실행해 헤더·설정·회원 카드·전체서비스 반응형을 검사했다. |
| OS-AH-003 | INAZINA 스타일과 범용 서비스명·독자 브랜드 일관성 | 공개 INAZINA 홈과 OpenSpring 로그인 화면에서 소문자 워드마크와 브랜드 색 구분을 확인했다. labels-test.mjs에서 범용 명칭을 검사했다. |
| OS-AI-001 | 프로젝트 배너와 팀 소개·공개 저장소별 문서 대조 | 공개 저장소 20개와 목록을 대조했다. 기존 19개 연결 문서를 확인하고 신규 winterliy.github.io는 별도 문서가 없어 검색으로 연결했다. |
| OS-AI-002 | INAZINA 서비스·법인·인물 구분 및 공개 근거와 추정 표시 | modules/AI/guide.ts·team.ts에서 시뮬레이터·법인·인물 링크를 구분하고 공개 개발 활동과 미확인 소유 관계를 별도로 표시한다. |
| OS-AI-003 | INAZINA 사이트 이미지와 관련 링크의 변경 필요 목록 작성 | coordination/handoffs/AI.md에 대표 이미지·모바일 크롭·링크 점검 목록을 작성했다. modules/AI/audit.py는 정적 사본 검사용이며 외부 사이트 수정은 제외했다. |
| OS-AJ-001 | 공통 서비스 모델과 계정별 데이터 경계 테스트 | modules/AJ/directory.test.mjs·review.test.mjs에서 공통 경로 분류와 개인 자료 소유권·메시지 참여자 정책을 정적으로 검사한다. |
| OS-AJ-002 | INAZINA Workspace·NARU 이동 및 공개 경로 실패 시 대체 | modules/AJ/fallback.test.mjs의 경로 검증과 hub.ts의 공식 사이트 대체 링크를 확인했다. 외부 사이트로 상태 확인 요청을 자동 전송하지 않는다. |
| OS-AJ-003 | GitHub 런타임 의존성과 Supabase 이관 잔여물 점검 | modules/AJ/runtime.test.mjs와 test.mjs에서 GitHub API·원본 파일 호출과 이전 문서 번들 의존성을 확인한다. 공개 외부 링크와 Pages 호스팅은 유지한다. |
