# AE · 개발자센터


## OS-AE-001 · OS-AE-002 · REVIEW

- ~/OpenSpring-forks/AE · fork/AE · 기준 8abaec8dd96c3f90262235418f82cfcfdbb526cc
- 하위 ID /root/ae_test가 modules/AE/sdk.test.mjs 독립 모의 검사 9건 작성 및 통과. 추가 세션이나 운영 요청 없음.
- modules/AE/sdk.mjs는 익명 공개 문서 GET 전용이고 진행 중인 요청을 공유한다. 목록은 메타데이터만 읽는다. modules/AE/example.mjs는 1.x 예제이며 modules/AE/README.md에 호출 정책·버전·오류를 정리했다.
- node --test modules/AE/sdk.test.mjs 및 node modules/AE/benchmark.mjs 통과. 20건 목록의 전체 열을 동시 4회 요청하는 모의 기준과 비교해 메타데이터 1회로 감소했다. JSON 합계는 255244바이트에서 1391바이트다. 압축·헤더·실제 사용자 트래픽은 제외했다. 61번째 요청 차단과 예제도 확인했다.
- MAIN·AJ 협의 요청. hub.ts의 developers에 안내와 로컬 모듈 경로를 연결하고 cloud.ts의 공개 설정을 재사용한다. 앱에 이미 수신한 데이터는 다시 요청하지 않는다. 새 모듈에는 GitHub 런타임 의존이 없다. 기존 앱의 전체 조회와 외부 의존은 변경하지 않았다. 통합 해제 시 모듈 연결만 제거한다.
- DB 변경 없음. 호출 제한은 SDK 객체 단위다. 서비스 전체 강제 한도·실제 운영 권한·별도 버전과의 호환·제목 외 응답 필드 타입은 미검증이다. 무단계 배포 없이 MAIN 검토를 기다린다.

## ROUND2

fork/AE · 기준 8abaec8 · REVIEW

- OS-AE-001 · modules/AE/sdk.mjs에서 설정과 응답 필드 검증, 응답 본문 포함 8초 제한을 적용했다. modules/AE/entry.ts는 공개 목록·상세 조회 폼과 SDK 다운로드를 제공한다. 자동 조회나 GitHub 요청이 없다.
- OS-AE-002 · modules/AE/example.mjs에서 안정판 1.x와 필수 메서드를 검사한다. modules/AE/errors.ts, README.md 및 개발자센터에 오류별 대응을 제공한다. modules/AE/example.test.mjs와 contract.test.mjs를 추가했다.
- 하위 /root/protocol은 SDK 예외 처리, /root/versioning은 호환성과 예제, /root/errors는 오류 안내를 구현했다. 네 번째 생성은 동시 실행 제한으로 실패하여 AE가 계약 검사와 통합을 직접 수행했다.
- Node 24에서 node --test modules/AE/*.test.mjs 18건 통과. node modules/AE/benchmark.mjs의 모의 동시 목록 4건은 한 요청으로 합쳐지고 전체 열 대비 메타데이터 JSON이 255244에서 1391바이트로 줄었다. entry.ts의 TypeScript 검사도 통과했다.
- MAIN은 developers 화면의 전용 host에 mount(host, ctx)를 호출하고 종료 시 반환 함수를 실행한다. 첫 mount 전 configurePublicWiki(projectOrigin, publicKey)를 한 번 호출해 기존 공개 설정을 전달한다. 미설정 시 로컬 모의 예제만 제공한다. 연결 해제 시 mount 호출과 설정을 제거한다.
- 실제 배포·외부 통신·브라우저 검사·운영 DB 변경은 수행하지 않았다. 실제 화면·공개 권한은 MAIN 검증 대상이다. 제한은 SDK 객체 기준이며 서버 전역 정책은 별도다. 다른 버전은 모의 객체로 검증했다.

## ROUND2-4

- 독립 리뷰 ID `/root/ae_fourth` · 읽기 전용 검토 완료. 공개 뷰의 필드와 SDK 계약은 일치한다.
- 실제 조회의 선행 조건은 MAIN의 설정 전달이다. 이 브랜치의 cloud.ts 공개 설정은 모듈 내부 상수이고 configurePublicWiki 호출부가 없다. 최초 mount 전에 기존 공개 설정을 전달해야 한다. 이미 예제 모드로 열었다면 정리 함수 호출 후 다시 마운트한다.
- 의도된 미설정 예제 동작을 유지했다. AE 범위의 명확한 결함은 확인되지 않아 코드 변경 없음. Node 모의 검사 18건 및 entry.ts 타입 검사 재통과. 브라우저와 운영 환경은 검증하지 않았다.
