# A · OS-A-001 · REVIEW

기준 커밋 `8e9c152`에서 작업했다. MAIN이 검토한 뒤 통합한다.

- `wiki.ts`에 Marked 인라인 확장을 추가해 `--취소선--`과 안쪽 강조를 처리한다. 렌더링 후 DOMPurify 정제 단계는 그대로 유지했다.
- `scripts/wiki-inline-test.mjs`가 로컬 Vite와 Chrome에서 실제 문서 렌더러를 호출한다. 독립 실행하며 종료 시 서버와 브라우저를 닫는다.
- `node scripts/wiki-inline-test.mjs` 통과. 기존 Markdown 취소선, 이스케이프, 인라인·블록 코드, URL, 꺾쇠, 수평선, 닫히지 않은 구문 및 양쪽에 빈칸이 있는 대시를 확인했다.
- `node_modules/.bin/tsc --noEmit --target esnext --moduleResolution bundler --skipLibCheck --types vite/client *.ts` 통과.

한 줄 안에서 경계에 공백이 없는 구문을 처리한다. 같은 종류의 취소선을 중첩하는 경우와 내부에 닫는 구분자가 담긴 복합 마크업은 별도 검증이 필요하다. 기존 색상 처리에서 3자리 색상과 테마별 조합, 루비 주석의 색상 옵션은 추가 점검 대상이다. DB 변경은 없다. 로컬 의존성 링크는 인계 대상에서 제외한다.
