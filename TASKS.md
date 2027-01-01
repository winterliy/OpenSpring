# OpenSpring 개발 체크리스트

[로드맵](ROADMAP.md) · [진행 현황](coordination/STATUS.md) · [운영 원칙과 제외 항목](coordination/DECISIONS.md) · [기존 기능 점검](coordination/AUDIT.md)

이 목록은 남은 구현과 재검증을 관리한다. TODO에는 일부 기능이 구현되어도 완료 기준을 아직 검증하지 못한 경우가 포함된다. BLOCKED는 외부 설정이 필요한 범위다. MAIN이 검증한 상태만 갱신한다.

[통합 검사 기록](coordination/ROUND2.md)에서 검증 환경과 남은 설정을 확인할 수 있다. REVIEW는 인계 결과를 받은 항목이며 전체 완료 기준을 확인하는 중이다.

## A · [위키 문법](coordination/tasks/A.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-A-001 | DONE | 나무마크 --취소선--을 코드와 링크 주소를 보존하며 렌더링 |
| OS-A-002 | DONE | 틀·매크로·중첩 문법을 Markdown과 섞은 호환 사례 검증 |
| OS-A-003 | DONE | 공개 위키 엔진별 문법 차이와 미지원 목록 작성 |

## B · [문서 이력](coordination/tasks/B.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-B-001 | REVIEW | 서로 다른 줄 병합과 같은 줄 충돌을 실제 저장까지 검증 |
| OS-B-002 | REVIEW | 이동·삭제·복원 후 이전 판과 넘겨주기 유지 |
| OS-B-003 | DONE | 문서 병합·분리 시 원본 이력과 충돌 방지 |

## C · [Spring Writer](coordination/tasks/C.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-C-001 | REVIEW | 블록 단위 이동과 실행 취소 후 원문 보존 |
| OS-C-002 | REVIEW | 선택 영역 밖까지 시각 편집 및 .ispr 왕복 |
| OS-C-003 | REVIEW | 문법 자동완성·오류 위치·수정 제안 |

## D · [문서 컴포넌트](coordination/tasks/D.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-D-001 | DONE | 42종 입력·피드백·도움말 요소의 키보드 동작 검증 |
| OS-D-002 | REVIEW | 접기·탭·목차·콜아웃·인용·배지·다단·진행률을 모바일에서 검증 |
| OS-D-003 | DONE | 조건부 서식과 셀 스파크라인의 빈 값 처리 |

## E · [문서 미디어](coordination/tasks/E.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-E-001 | REVIEW | Mermaid·차트·수식·도형 편집 후 다시 열기 |
| OS-E-002 | REVIEW | 이미지·영상·링크 삽입과 임베드 실패 시 원문 제공 |
| OS-E-003 | REVIEW | PPTX 레이아웃 왕복과 PDF·인쇄 페이지 검증 |

## F · [코드박스](coordination/tasks/F.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-F-001 | REVIEW | 언어별 입력·인자·다중 테스트·파일 결과 비교 |
| OS-F-002 | REVIEW | 다중 파일과 의존성 고정 후 재실행 |
| OS-F-003 | REVIEW | HTML·CSS·React 격리와 실행 중단·시간 제한 검증 |

## G · [크롤러](coordination/tasks/G.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-G-001 | REVIEW | robots·noindex·제외 요청 및 재시도 정책 테스트 |
| OS-G-002 | REVIEW | 변경분 재수집·중복 URL 병합 |
| OS-G-003 | REVIEW | 허용 사이트 본문 수집 범위와 비용 추적 |

## H · [색인](coordination/tasks/H.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-H-001 | REVIEW | 본문과 제목 색인을 분리해 출처별 건수 측정 |
| OS-H-002 | REVIEW | 색인 교체 실패 시 직전 판 복구 |
| OS-H-003 | REVIEW | 대규모 색인 페이지 경계와 지연 측정 |

## I · [검색 순위](coordination/tasks/I.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-I-001 | DONE | 띄어쓰기 충돌과 반복 질의 조사 처리 수정 |
| OS-I-002 | REVIEW | 오타·초성·한영·유의어와 관련도 평가 |
| OS-I-003 | REVIEW | 일치 제목 우선순위와 역링크 가중치 비교 |

## J · [외부 검색](coordination/tasks/J.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-J-001 | REVIEW | 문서 영상·유튜브 바로가기·키 누락 시 안내 검증 |
| OS-J-002 | BLOCKED | YouTube API 영상 검색과 페이지 토큰 실제 검증 |
| OS-J-003 | BLOCKED | 네이버 인증·사용자별 호출 한도와 Google 엔진 설정 |
| OS-J-004 | REVIEW | 논문·통계·뉴스·이미지 결과별 재시도와 중복 제거 |

## K · [검색 화면](coordination/tasks/K.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-K-001 | REVIEW | 계산기·세계시계·단위변환·날씨의 첫 화면 카드 유지 |
| OS-K-002 | REVIEW | 실검 동의 철회·3인 기준·시간 만료 검증 |
| OS-K-003 | REVIEW | 자동완성·탭·검색 기록 삭제와 내외부 결과 혼합·다음 페이지 확인 |

## L · [데이터베이스](coordination/tasks/L.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-L-001 | REVIEW | 관계형 필드와 롤업을 원본 수정 시 재계산 |
| OS-L-002 | REVIEW | 필터·그룹·정렬·수식 순환 참조 검증 |
| OS-L-003 | REVIEW | 칸반·갤러리·타임라인에서 같은 행 편집 |

## M · [지식 연결](coordination/tasks/M.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-M-001 | REVIEW | 링크 그래프와 무한 캔버스 위치 저장 |
| OS-M-002 | REVIEW | 블록 참조와 동기화 블록 삭제 처리 |
| OS-M-003 | REVIEW | Obsidian·Notion의 Markdown·CSV 가져오기 검증 |

## N · [협업](coordination/tasks/N.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-N-001 | REVIEW | 공동 초안 공유 해제 후 저장 거부 |
| OS-N-002 | REVIEW | 선택 문장 의견과 수정 제안 상태 추적 |
| OS-N-003 | REVIEW | 템플릿·자동화·플러그인 권한 및 실패 복구 |

## O · [개인 기록](coordination/tasks/O.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-O-001 | REVIEW | 캘린더 반복 일정·할 일·공유 취소 |
| OS-O-002 | REVIEW | 메모·다이어리 동기화와 검색 |
| OS-O-003 | REVIEW | 1,000건 초과 시 캘린더·가계부 합계 누락 검증 |
| OS-O-004 | REVIEW | 가계부 예산·기간 통계와 여행 수첩 저장 |

## P · [카페·블로그](coordination/tasks/P.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-P-001 | REVIEW | 카페 가입 승인·등급·운영진 권한 |
| OS-P-002 | REVIEW | 블로그 이웃·구독·스킨·예약 발행 |
| OS-P-003 | REVIEW | 게시판 공개 범위와 삭제 권한 검증 |

## Q · [내부 통신](coordination/tasks/Q.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-Q-001 | REVIEW | 내부 메일 첨부·읽음·폴더 권한 검증 |
| OS-Q-002 | DONE | 쪽지·그룹 대화에서 탈퇴 후 접근 차단 |
| OS-Q-003 | REVIEW | 주소록 그룹과 가져오기 중복 처리 |

## R · [지식·지원](coordination/tasks/R.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-R-001 | REVIEW | Q&A 채택·전문가 평판과 내부 용어·지식백과 연결 |
| OS-R-002 | REVIEW | 폼 분기와 응답 통계 권한 |
| OS-R-003 | REVIEW | 교육 진도·시험·수료 및 고객센터 문의 답변 |

## S · [영상](coordination/tasks/S.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-S-001 | REVIEW | 채널·구독·추천·재생목록 저장 |
| OS-S-002 | REVIEW | 숏폼 세로 피드와 반응 기록 |
| OS-S-003 | REVIEW | 라이브 예약·관리·채팅에서 실제 송출 차단 검증 |

## T · [출판](coordination/tasks/T.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-T-001 | REVIEW | 웹툰·웹소설 회차 발행과 이어보기 |
| OS-T-002 | REVIEW | 도서 검색·서재·독서 기록·리뷰 검증 |

## U · [상거래](coordination/tasks/U.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-U-001 | REVIEW | 쇼핑 옵션·재고와 중고 판매자 관리 |
| OS-U-002 | REVIEW | 광고 성과와 멤버십 등급·혜택 |
| OS-U-003 | REVIEW | 기부 캠페인과 외부 결제 구조에서 금전 처리 차단 |

## V · [장소·교통](coordination/tasks/V.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-V-001 | REVIEW | 지도·장소·음식·경로 검색 |
| OS-V-002 | REVIEW | 여행·숙박·티켓·찜에서 예매 차단 검증 |
| OS-V-003 | BLOCKED | 항공·선박·기차·버스 운행 정보 실제 제공 범위 확인 |

## W · [정보 서비스](coordination/tasks/W.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-W-001 | REVIEW | 뉴스 분야별 출처와 갱신 시각 표시 |
| OS-W-002 | BLOCKED | 증권·은행·대출·부동산 데이터 이용 조건 검증 |
| OS-W-003 | REVIEW | 번역기 언어별 실패 및 원문 보존 |

## X · [신고·중재](coordination/tasks/X.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-X-001 | DONE | 신고 접수·담당자 처리·이의신청 이력 |
| OS-X-002 | REVIEW | 차단·그룹 ACL과 토론 중재·종료 검증 |
| OS-X-003 | REVIEW | 문서 훼손 감지·복구·감사 로그 점검 |

## Y · [접근성](coordination/tasks/Y.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-Y-001 | DONE | 키보드 본문 이동 후 라우트 유지 |
| OS-Y-002 | REVIEW | 모바일·고대비·스크린리더 점검 |
| OS-Y-003 | REVIEW | PWA 설치·오프라인 지원과 개인 정보 캐시 제외 |

## Z · [통합 품질](coordination/tasks/Z.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-Z-001 | REVIEW | 핵심 흐름별 회귀 검사 및 브라우저 차이 기록 |
| OS-Z-002 | REVIEW | 성능 기준·실패 재현 절차와 기능 문서 검증 |

## AA · [자산 관리](coordination/tasks/AA.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AA-001 | REVIEW | 첨부파일 버전·중복·삭제 후 참조 추적 |
| OS-AA-002 | REVIEW | 스토리지 용량·읽기 권한과 미리보기 검사 |

## AB · [알림](coordination/tasks/AB.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AB-001 | REVIEW | 통합 알림함의 구독·읽음·수신 거부 |
| OS-AB-002 | BLOCKED | 브라우저 푸시 등록·철회와 발송 환경 검증 |

## AC · [계정 보호](coordination/tasks/AC.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AC-001 | REVIEW | 이메일 선인증·복구와 관리자 전용 경로 회귀 검사 |
| OS-AC-002 | REVIEW | 기기별 로그인 기록과 세션 해제·2단계 인증 |
| OS-AC-003 | REVIEW | 개인정보센터·약관·계정 삭제·내보내기 점검 |

## AD · [운영 복구](coordination/tasks/AD.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AD-001 | REVIEW | 격리 환경에서 백업 복원 및 건수 대조 |
| OS-AD-002 | REVIEW | 로그 비식별화·장애 경보·복구 절차 작성 |

## AE · [개발자센터](coordination/tasks/AE.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AE-001 | REVIEW | 공개 API 읽기 범위와 호출량 정책 정의 |
| OS-AE-002 | REVIEW | SDK 예제·버전별 호환성과 오류 문서 검증 |

## AF · [현지화](coordination/tasks/AF.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AF-001 | REVIEW | 언어 선택·누락 문자열 대체 |
| OS-AF-002 | REVIEW | 날짜·시간대·통화·숫자 형식 테스트 |

## AG · [검색 평가](coordination/tasks/AG.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AG-001 | DONE | 한국어·별칭·역링크·색인 페이지 경계 고정 사례 검증 |
| OS-AG-002 | REVIEW | 스팸·중복과 순위 품질 지표 비교 |

## AH · [디자인 시스템](coordination/tasks/AH.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AH-001 | REVIEW | OpenSpring·Spring Writer 로고와 밝은·어두운 테마 검증 |
| OS-AH-002 | REVIEW | 통합 포털 헤더·명령·설정·회원 카드·전체서비스 반응형 검증 |
| OS-AH-003 | REVIEW | INAZINA 스타일과 범용 서비스명·독자 브랜드 일관성 |

## AI · [공개 콘텐츠](coordination/tasks/AI.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AI-001 | REVIEW | 프로젝트 배너와 팀 소개·공개 저장소별 문서 대조 |
| OS-AI-002 | REVIEW | INAZINA 서비스·법인·인물 구분 및 공개 근거와 추정 표시 |
| OS-AI-003 | REVIEW | INAZINA 사이트 이미지와 관련 링크의 변경 필요 목록 작성 |

## AJ · [서비스 연결](coordination/tasks/AJ.md)

| ID | 상태 | 완료 기준 |
| --- | --- | --- |
| OS-AJ-001 | REVIEW | 공통 서비스 모델과 계정별 데이터 경계 테스트 |
| OS-AJ-002 | REVIEW | INAZINA Workspace·NARU 이동 및 공개 경로 실패 시 대체 |
| OS-AJ-003 | REVIEW | GitHub 런타임 의존성과 Supabase 이관 잔여물 점검 |
