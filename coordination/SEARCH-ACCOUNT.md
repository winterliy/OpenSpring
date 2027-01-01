# 검색·탈퇴·알림 적용 범위

## 검색 결과 순서

- [Apache Lucene의 BM25](https://lucene.apache.org/core/9_11_0/core/org/apache/lucene/search/similarities/BM25Similarity.html)를 참고해 k1 1.2, b 0.75로 반복 횟수와 필드 길이를 보정한다. 한글 조사와 합성어 검색을 유지하기 위해 공백 기준 단어 대신 정규화한 부분 문자열을 센다. 제목과 별칭 가중치는 본문의 4배다.
- [Meilisearch의 근접도 규칙](https://www.meilisearch.com/docs/capabilities/full_text_search/relevancy/ranking_rules)을 참고해 검색어가 순서대로 가깝게 나오는 경우 가점을 준다. 제목 일치 우선순위와 제외어, 정렬 선택은 유지한다. 웹 결과는 공개 허용된 본문도 검사하고 페이지를 나누기 전에 정렬한다.
- [OpenSearch RRF](https://docs.opensearch.org/latest/vector-search/ai-search/hybrid-search/rrf/)는 여러 순위 목록을 합친다. 현재 외부 공급자마다 검색 시점과 페이지 경계가 달라, 동일 문서 집합을 비교할 수 있는 내부 검색부터 조정했다.
- 세 문서의 동일 질의 ‘검색 품질’ 한 사례에서 기존 입력 순서와 새 순서를 비교한 nDCG@3은 0.541에서 0.983으로 변했다. 전체 검색 품질을 추정하는 수치는 아니다. 재현 명령은 `node --test modules/AG/lexical-test.mjs`다.

## 외부 데이터

| 작업 | 실제 조회 범위 | 남은 제한 |
| --- | --- | --- |
| OS-J-002·003 | 검색 후 외부 검색 또는 영상 탭에서 [Wikidata 공식 사이트](https://www.wikidata.org/wiki/Property:P856)와 [영상 ID](https://www.wikidata.org/wiki/Property:P1651)를 요청한다. 위키백과 인용 링크와 자체 색인도 유지한다. | YouTube 전체 검색 및 네이버·Google의 원본 순위에는 각 제공사 설정이 필요하다. |
| OS-V-003 | [대전 1호선](https://www.data.go.kr/data/15000960/fileData.do) 22개 역과 [광양 출발 시외버스](https://www.data.go.kr/data/15041760/fileData.do) 286건은 공개 파일 기준이다. [Entur](https://developer.entur.org/pages-journeyplanner-journeyplanner/)에서 노르웨이 항공·철도·버스·여객선을 선택 조회한다. | 국내 자료는 각각 2025-08-31, 2026-09-18 기준이며 전국 실시간 정보는 아니다. |
| OS-W-002 | 세계은행 한국 지표에 [ECB 기준환율](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml)과 [유로존 예금금리](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/key_ecb_interest_rates/html/index.en.html)를 추가했다. 예약 빌드에서 갱신하며 원화 환산 기준일과 출처를 표시한다. | 종목별 실시간 시세, 은행별 대출 조건과 개별 부동산 거래가는 포함하지 않는다. |

## 회원 탈퇴 OS-AC-003

1. 계정 자료를 내려받고 비밀번호로 다시 로그인한다. 15분 안에 내 계정 → 계정 보안과 개인정보 → 이용 조건·개인정보와 탈퇴에서 상태 확인 후 신청한다.
2. 운영자는 사이트 관리 → 탈퇴 처리에서 검토 확인을 누른 후 목록을 새로 고친다. 같은 관리자가 비밀번호 로그인 후 15분 안에 신청 번호 끝 8자와 최종 확인을 입력해야 한다. 관리자는 자신이나 다른 관리자 계정을 삭제할 수 없다. 소유 파일이 있으면 보류한다. 파일을 자동 삭제하지 않는다.
3. 회원은 최종 삭제 전까지 취소할 수 있다. 재신청하면 새 번호가 발급된다. 삭제는 로그인 계정 및 외래 키로 연결된 개인 자료에 적용된다. 공개 글·편집 이력, 상대가 받은 메시지, 기기의 로컬 자료는 남을 수 있다. [Supabase 계정 관리](https://supabase.com/docs/guides/auth/managing-user-data)에 따라 이미 발급된 접근 토큰은 만료까지 유효할 수 있다.
4. 감사 이력에는 처리자, 작업과 신청 번호를 기록한다. 격리 DB에서 가상 회원의 최종 삭제를 검증한다. 운영 회원으로 삭제 테스트를 하지 않는다.

## 백그라운드 푸시 OS-AB-002

알림센터에서 메일·쪽지·대화 주제를 선택하고 푸시 등록·갱신을 직접 누른 기기만 등록한다. 기기당 한 주소, 회원당 최대 5개다. 주제를 추가하면 다시 등록하고, 해제하거나 로그아웃하면 기기 구독 해제를 시도한다. 일반 메시지 발송 후 서버가 발신자·수신자·구독 주제와 중복 발송 여부를 확인한다. 실제 메시지나 발신자를 담지 않는다. 그룹 대화와 댓글은 대상에서 제외한다.

notify 함수는 요청 본문을 처리하기 전에 Supabase Auth getUser로 토큰을 검증한다. 서명키는 Vault에 보관한다. 비회원 거부, 격리된 DB의 수신자 경계, 발송 중복 방지, 기기 해제는 검사했다. 실제 기기에서 수신하려면 사용자 동의가 필요하며 실기기 전송 확인은 남아 있다.

화면 낭독기와 실기기 PWA 검증은 보류했다.
