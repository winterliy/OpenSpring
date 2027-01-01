# W · 정보 서비스


## OS-W-001 · OS-W-003 REVIEW

- 기준 8abaec8, fork/W, OpenSpring-forks/W. 독립 검토자 /root/wcheck는 원문 링크·게시물 갱신 시각 재사용과 오래된 번역 결과 차단을 권고했다. 하위 변경 없음.
- modules/W/info.ts에 뉴스 분야·출처·한국 시각 표시와 기기 번역 요청 병합, 취소·미지원·실패 안내, 입력 변경 시 결과 무효화를 구현했다. 원문은 보존한다. GitHub 호출·신규 외부 요청·DB 변경 없음.
- MAIN이 modules/W/connect.patch를 검토해 hub.ts와 publish.ts에 적용해야 한다. 다른 담당과 같은 파일이므로 충돌 시 해당 부분만 수동 통합하고 타입 검사 및 브라우저 검사를 진행한다. 패치 파일 자체는 통합 후 제외 가능하다.
- node modules/W/test.mjs 통과. 동일 요청 동시 10회에서 기존 코드상 10회이던 언어 확인·생성 호출이 모의 엔진에서 각 1회였다. 뉴스 100행 예시에서 kind 제외 시 압축 전 JSON 19,891 → 18,491바이트. 실제 네트워크 측정은 아니다. 출처와 시각은 목록에서 재사용하므로 추가 조회 0회. patch --dry-run -p1 < modules/W/connect.patch 통과.
- 뉴스는 제목의 [경제] 등 명시된 분야 기준이며 최근 100개 공유 글의 수정 시각이다. 원문 기사 수정 시각은 알 수 없다. 실제 언어팩·외부 발송·운영 DB 시험 없음. OS-W-002는 금융 및 부동산 데이터 제공 계정·이용 범위 확인 전까지 BLOCKED다.

## ROUND2

fork/W · 기준 8abaec8 · REVIEW. 하위 /root/wnews, /root/wfinance, /root/wtranslate가 각각 뉴스, 자료 검증, 번역 취소를 담당했다. 네 번째 생성은 동시 실행 제한으로 거절되어 W가 직접 통합 및 모의 테스트를 맡았다.

- OS-W-001 · modules/W/news.ts에서 최근 100건의 공개 공유 글을 제목 분야별로 걸러 출처 도메인·공유 글 갱신 시각과 링크를 제공한다. 분야가 없으면 미분류다. 첫 인계 기준 목록에 resource와 updated_at이 없어 뉴스 목록에만 이 두 필드를 추가한다. 기존 조회를 재사용하며 추가 요청은 없다. 1차 전송량 수치는 기존 전체 필드 조회 대비 모의 결과로 이번 기준 대비 절감량이 아니다.
- OS-W-002 · modules/W/finance.ts와 finance-test.mjs. 미설정 시 요청 0회, 세 분야 동시 열람 시 같은 JSON을 1분간 공유해 모의 요청 3회를 1회로 줄인다. HTTPS 동일 출처 JSON에 한하며 항목별 출처와 약관 주소의 origin 일치, 재배포 승인 표시, 검토일 및 유효 기한을 검사한다. 실제 제공자 계약과 재배포 허가 확인은 BLOCKED다. 승인 전에는 기본값 그대로 둔다. 승인 후에만 finance.ts 상단 스키마의 공개 파일과 openspring-finance 메타 설정을 사용한다. 접근 제한 자료·키는 넣지 않는다.
- OS-W-003 · modules/W/info.ts에서 언어 변경·입력 변경 시 이전 작업을 취소하고 권한 거부·지원 불가·다운로드 실패 등을 구분한다. 원문과 명시적 외부 번역 버튼은 유지한다.
- MAIN은 modules/W/entry.ts의 mount를 news, stocks, bank, realty, translate에서 호출하고 이동 시 반환된 정리 함수를 실행한다. 1차 connect.patch는 이력용이다. **round2.patch만** 1차 동시 인계본 기준으로 hub.ts와 publish.ts에 적용한다. 타 담당 변경과 겹치면 선택 필드 및 setNewsRows 호출과 translationPanel 연결을 수동 병합한다. 패치 두 개는 배포 제외 권장.
- node modules/W/test.mjs, node modules/W/finance-test.mjs 및 tsc --noEmit --strict --target esnext --moduleResolution bundler --skipLibCheck modules/W/*.ts 통과. 1차 기준 복사본에서 patch --dry-run -p1 통과. 자동 GitHub 호출·운영 DB 변경·외부 전송·브라우저 실행 없음. 실제 UI·언어팩·통합 타입 검증은 MAIN에 요청한다.

## ROUND2-4

네 번째 독립 검토자 `/root/wround2review`가 읽기 전용으로 기준 라우터를 확인했다. 기준 main.ts 150행은 hub 호출로 종료하므로 round2.patch만 적용하면 entry.ts 화면이 열리지 않는다. MAIN의 공통 라우팅에서 hub 완료 후 현재 경로가 유지되는지 확인하고 전용 영역에 mount를 호출한 뒤 경로 변경 시 반환된 정리 함수를 실행해야 한다. W 코드 내부에 확인된 차단 오류가 없어 코드 변경은 없다.
