# AF · 현지화


## OS-AF-001 · OS-AF-002 — REVIEW

- 경로 `~/OpenSpring-forks/AF`, 브랜치 `fork/AF`, 시작 SHA `8abaec8dd96c3f90262235418f82cfcfdbb526cc` (MAIN 동기화 기준).
- 독립 검토 하위 에이전트 `/root/af_review`가 `modules/AF/test.mjs`를 작성하고 Node 테스트 7건 통과. 반복 렌더링과 저장 실패, 시간대와 통화 형식, 외부 호출 부재를 검토했다.
- `modules/AF/index.ts`에 한·영 언어 선택기, 기기 저장소 선택적 연동, 한국어 → 키 문자열 대체, 날짜·시간·통화·숫자 포맷을 제공한다. 리소스는 내장하며 GitHub와 별도 번역 서버를 호출하지 않는다. 언어 변경 시 캐시를 초기화하고 종류별 최대 32개만 유지한다.
- `node --test modules/AF/test.mjs` 7/7 통과. 서울·UTC 연도 경계, 뉴욕 서머타임, KRW·JPY·USD, 잘못된 시간대와 통화 코드, 중복 호출을 확인했다.
- `node modules/AF/benchmark.mjs` 통과. 같은 100행을 처리하는 무캐시 비교 구현 대비 Intl 생성 400→4회, 저장소 조회 100→1회, 출력 동일. 네트워크 0→0회. TypeScript 소스 4,172바이트, gzip 1,727바이트. 기존 운영 사이트의 전송량 개선을 측정한 값은 아니다.
- MAIN 요청: 설정 화면에서 `createLocale("ko", localStorage)`를 한 번만 생성하고 저장소 자체 접근이 차단되면 인자 없이 생성한다. 기존 설정 입력 처리와 분리해 `languagePicker(locale, repaint)`를 form 밖에 추가한다. 변경 시 번역 대상 UI를 다시 그리고 설정 초기화 시 `locale.setLanguage("ko")`를 호출한다. 날짜·시간 기본값은 서울이며 유효하지 않은 시간대와 통화는 호출자가 RangeError를 처리한다.
- 공통 화면과 DB 변경 없음. 실제 브라우저 언어 선택, 전체 UI 번역, 번들 크기 및 프로젝트 TypeScript 검사는 MAIN에서 확인 필요. AF에 의존성 설치가 없어 Node 24 내장 TypeScript 실행으로 검증했다. 스테이징·커밋·푸시·배포 없음.

## ROUND2

- fork/AF · OS-AF-001 및 OS-AF-002 · REVIEW. 기존 index.ts와 테스트를 유지했다.
- modules/AF/entry.ts에서 language 화면을 host 안에 렌더링하고 해제 함수를 반환한다. OS-AF-001은 한·영 전환, 누락 문구의 한국어·키 대체, 언어·시간대·통화 저장, 초기화 및 저장소 접근 거부 시 화면 내 유지까지 구현했다.
- OS-AF-002는 19개 시간대와 14개 통화, 날짜·시각·숫자·금액 미리보기를 제공한다. 숫자 입력은 총 15자리와 소수부 6자리까지 허용한다. 환율을 적용하지 않는다.
- 하위 ID /root/labels → modules/AF/labels.ts 문구 13개, /root/prefs → modules/AF/preferences.ts 설정·중복 쓰기 방지, /root/limits → modules/AF/amount.ts 및 amount-test.mjs 입력 검증, /root/prefstest → modules/AF/preferences-test.mjs 저장소 오류·재시도 검사.
- node --test modules/AF/*test.mjs 12/12 통과. tsc --noEmit --target esnext --moduleResolution bundler --strict --skipLibCheck modules/AF/*.ts 및 git diff --check 통과. node modules/AF/benchmark.mjs의 100행 비교에서 포맷터 400→4, 저장소 읽기 100→1, 외부 요청 0→0. 금액 편집은 설정을 다시 읽거나 저장하지 않는다. GitHub 호출과 외부 리소스가 없다.
- MAIN은 language 라우트에서 modules/AF/entry.ts를 지연 로드하고 mount(host, ctx)를 호출한다. 이동 시 반환한 해제 함수를 실행한다. 별도 languagePicker 중복 연결은 생략한다. 공통 화면에서는 preferences()의 language, zone, currency를 읽어 createLocale에 전달한다. 공통 문자열의 전체 번역과 브라우저 통합 검증은 남아 있다. 설정은 브라우저 단위이며 예시 금액과 계정 정보는 저장하지 않는다. 운영 DB 변경 없음.
