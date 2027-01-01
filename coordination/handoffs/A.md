# A · OS-A-001 · REVIEW

기준 커밋 `8e9c152`에서 작업했다. MAIN이 검토한 뒤 통합한다.

- `wiki.ts`에 Marked 인라인 확장을 추가해 `--취소선--`과 안쪽 강조를 처리한다. 렌더링 후 DOMPurify 정제 단계는 그대로 유지했다.
- `scripts/wiki-inline-test.mjs`가 로컬 Vite와 Chrome에서 실제 문서 렌더러를 호출한다. 독립 실행하며 종료 시 서버와 브라우저를 닫는다.
- `node scripts/wiki-inline-test.mjs` 통과. 기존 Markdown 취소선, 이스케이프, 인라인·블록 코드, URL, 꺾쇠, 수평선, 닫히지 않은 구문 및 양쪽에 빈칸이 있는 대시를 확인했다.
- `node_modules/.bin/tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts` 통과.

한 줄 안에서 경계에 공백이 없는 구문을 처리한다. 같은 종류의 취소선을 중첩하는 경우와 내부에 닫는 구분자가 담긴 복합 마크업은 별도 검증이 필요하다. 기존 색상 처리에서 3자리 색상과 테마별 조합, 루비 주석의 색상 옵션은 추가 점검 대상이다. DB 변경은 없다. 로컬 의존성 링크는 인계 대상에서 제외한다.

## OS-A-002 · OS-A-003 · REVIEW

- 작업 경로 ~/OpenSpring-forks/A · fork/A · 기준 8abaec8. 기존 인계 기록은 보존했다.
- 독립 검토자 /root/review (하위 ID). 동일 링크 중복 조회와 포함 한도 이전의 불필요한 조회를 확인했고 중첩, 코드 블록, 문단 경계 시험을 제안했다.
- wiki.ts는 렌더마다 제목 조회 결과와 누락을 캐시한다. 순환·한도 초과를 조회 전에 처리한다. scripts/wiki-inline-test.mjs에 modules/A/fixtures.mjs를 연결했다. modules/A/compatibility.md에 엔진별 입력 차이와 제한을 정리했다.
- node scripts/wiki-inline-test.mjs 실행 결과 동일 제목의 틀 1개와 링크 100개 조회가 변경 전 201회에서 변경 후 1회로 줄었다. 새 회귀 단언은 수정 전 실패하고 수정 후 통과했다. 중첩과 문단 경계 등도 통과했다. 루트 TS 타입 검사와 git diff --check 통과.
- 해당 조회는 메모리 연산이고 wiki.ts에는 GitHub 런타임 요청이 없다. 이 경로의 전송량 절감은 없다. 앱 전역 네트워크 측정 및 외부 위키 엔진 호환 실행은 하지 않았다. DB 변경 없음. MAIN이 네 파일과 이 인계서를 함께 통합하고 필요 시 같은 단위로 복구한다.

## ROUND2

fork/A · 8abaec8 · REVIEW

- OS-A-001 기존 취소선 확장과 코드·링크 보호 유지. 브라우저 검사는 MAIN 전용이다.
- OS-A-002 wiki.ts에서 modules/A/arguments.ts와 sections.ts를 연결했다. 중첩 인자·이스케이프된 쉼표·등호, Markdown과 나무마크 문단 추출, 코드 보호, 순환과 확장량 제한을 처리한다. 렌더 단위 조회 캐시를 유지하고 문단 탐색은 다음 동급 제목에서 종료한다. GitHub 자동 호출 없음.
- OS-A-003 modules/A/compatibility.md에 문법 차이와 제한 갱신. 다른 엔진을 실행한 비교는 아니다.
- /root/args 인자 파서, /root/section 문단 추출, /root/test2 modules/A/unit.mjs 단위 검사, /root/edge2 예외 검토. 네 번째는 슬롯이 열린 뒤 재배정했다. 이메일 두 개가 섞인 문장과 중첩 쉼표 전달, 긴 닫기 펜스를 보완했다.
- node modules/A/unit.mjs 4건, 렌더러 확장 부분을 추출한 Node 임시 검사, 루트 TS 타입 검사, git diff --check 통과. 브라우저 실행 없음. 동일 취소선 중첩 및 잘못 닫힌 구문은 호환 보장 범위 밖이다.
- MAIN은 1차 파일을 포함해 wiki.ts, scripts/wiki-inline-test.mjs, modules/A 전체와 이 인계서를 통합한다. 기존 위키 테스트의 Chrome 채널은 MAIN에서 전용 Chromium headless로 바꿔 검증한다. DB 변경 없음.
