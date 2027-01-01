# OpenSpring 공개 문서 SDK 1.0.0

브라우저 또는 Node 24에서 로컬 ESM을 가져온다. GitHub API, 원격 스크립트, 계정 쿠키를 사용하지 않는다. MAIN이 배포 파일에 모듈을 포함해야 한다.

```js
import { firstDocument } from "./example.mjs";
const doc = await firstDocument(projectOrigin, publicKey);
console.log(doc?.title);
```

projectOrigin에는 신뢰할 수 있는 Supabase HTTPS 프로젝트 원점을, publicKey에는 해당 프로젝트의 공개용 sb_publishable_ 키를 지정한다. 관리 키를 전달하지 않는다. 원문은 신뢰할 수 없는 입력이므로 텍스트로 표시하거나 기존 위키 렌더러로 정제한다.

## 1.x 계약

createClient({baseUrl, publicKey})로 만든 한 객체를 재사용한다. GET /rest/v1/wiki_current의 익명 읽기 권한만 사용한다. 공개 목록에서 제외된 문서는 이 뷰에서 보이지 않는다. 삭제된 문서의 과거 이력 비공개를 보장하지 않는다.

- list({limit, offset})은 제목 오름차순으로 title, revision, edited_at을 담은 배열을 반환한다. 기본값 20과 0, 정수 범위 1~50과 0 이상이다. 페이지 사이에 변경이 생기면 중복이나 누락이 가능하다.
- get(title)은 제목과 일치하는 한 건에 source를 포함한다. 없으면 null이다.
- 같은 객체에서 진행 중인 동일 조회는 공유하고 결과는 읽기 전용으로 제공한다. 완료 후 재요청하면 다시 읽는다. 이미 앱에 로드한 자료가 있으면 우선 재사용한다.
- 60초 이동 구간에서 객체당 최대 60회 신규 요청을 허용한다. 실패도 포함한다. 서버 측 강제 한도는 MAIN이 별도로 결정한다. 8초 제한과 자동 재시도 없음이 기본이다.
- 1.x는 위 메서드와 필드를 유지한다. 비호환 변경은 새 주 버전에서 제공한다. example.mjs는 1.x 외 버전에 UNSUPPORTED_VERSION을 발생시킨다. 현재 시험한 버전은 1.0.0이다.

## 오류 대응

| code | 대응 |
| --- | --- |
| INVALID_ARGUMENT | 페이지 범위, 제목, 프로젝트 설정을 확인한다. 잘못된 URL 문자열도 이 코드로 처리한다. |
| RATE_LIMIT | 로컬 한도 또는 HTTP 429다. 즉시 재요청을 중지한다. |
| HTTP_ERROR | status를 확인하고 401·403이면 공개 키와 읽기 정책을 검토한다. |
| NETWORK_ERROR | 연결, 요청 시간 제한 또는 리디렉션을 확인한다. |
| INVALID_RESPONSE | JSON과 응답 배열, 제목·판 번호·수정 시각·상세 본문 필드를 확인한다. |

저장소 루트에서 node --test modules/AE/*.test.mjs와 node modules/AE/benchmark.mjs를 실행한다. 후자는 외부 연결 없이 예제와 61번째 요청 거절을 검증한다.

## 개발자센터 연결

entry.ts의 configurePublicWiki(projectOrigin, publicKey)를 최초 한 번만 호출하고 developers 경로에서 mount(host, ctx)를 실행한다. 설정을 생략하면 예제 데이터만 사용한다. 화면을 떠날 때 반환된 정리 함수를 호출한다. 조회는 폼 제출 시에만 실행한다.
