# AA · 자산 관리


## OS-AA-001 · OS-AA-002 · REVIEW

- 작업 루트 `OpenSpring-forks/AA`, 브랜치 `fork/AA`, 시작 기준 `8abaec8`. 하위 검토 ID `/root/aa_review`.
- 신규 `modules/AA/assets.ts`, `modules/AA/assets.test.mjs`. 기존 인계서 `coordination/handoffs/AA.md`에 기록 추가.
- 기존 media.ts의 attach를 하위 검토자가 모의 버킷으로 실행했다. 같은 내용의 1MiB 파일 3개에 업로드 3회, 본문 3,145,728바이트였다. 새 모듈은 SHA-256과 확장자로 중복을 합쳐 같은 조건에서 1회, 1,048,576바이트였다. 동일 파일 재시도는 성공 캐시를 사용하고 실패한 요청은 재전송할 수 있다. 헤더 비용 제외, GitHub 조회와 외부 의존 없음.
- Node 24.21.0에서 `node --test modules/AA/assets.test.mjs` 6개 통과. 동시·반복 전송, 미지원·용량 초과 사전 거부, 실패 후 재시도, 버전 충돌과 삭제 후 과거 참조, 미리보기 접근 거부 및 URL 해제, 동시 용량 예약을 확인했다.
- MAIN 연결 요청. E와 협의해 media.ts에서 회원과 버킷별로 createAssets(bucket, availableBytes)를 한 번 생성하고 계정 변경 시 폐기한다. 업로드 확인 후 uploadBatch에 파일 배열을 주고 반환된 순서대로 url을 삽입한다. 실패 시 같은 인스턴스로 재시도한다. 버전 변경은 revise(논리 이름, 현재 판 번호, 파일 또는 null), 문서 저장은 setReferences(문서와 판 식별자, 실제 URL 목록)를 호출한다. localPreview의 close는 미리보기 종료 시 호출한다.
- 버전·참조·용량은 인스턴스 내부 기록이다. 인스턴스 간 지속성, 서버 용량 조회, 과거 판 전체 스캔, 물리 삭제는 미구현이다. 공개 wiki-media의 읽기는 UI 플래그로 보호할 수 없다. 비공개 파일에는 별도 비공개 버킷과 서버 정책이 필요하다. 일일 10건 및 권한 판정은 기존 서버에 맡긴다. MIME은 선언값만 검사한다. 실제 운영 업로드, 화면 연결, TS 빌드는 미검증이다. DB와 공유 코드 변경 없음. 복구 시 MAIN에서 모듈 연결을 해제한다.

## ROUND2

- fork/AA · OS-AA-001, OS-AA-002 · REVIEW. 하위 /root/refs가 이력 색인, /root/preview가 미리보기, /root/storage가 할당량을 담당했다. 네 번째 생성은 스레드 한도로 실패해 AA가 직접 오류 테스트와 통합을 수행했다.
- OS-AA-001 · modules/AA/assets.ts의 선택형 저장소에 회원·프로젝트별 파일 지문, UUID와 버전·삭제 표시를 보존한다. references.ts는 해당 프로젝트의 공개 버킷 URL만 판별로 중복 제거한다. writer.ts에서 업로드와 이력을 연결했다. 동일 PNG 2건과 재시작 후 1건은 모의 업로드 총 1회였다. GitHub 조회는 없다.
- OS-AA-002 · preview.ts가 9개 형식의 첫 256바이트 이내 서명, 크기·권한과 URL 해제를 검사한다. quota.ts와 미적용 storage.sql 초안은 본인 사용량·파일 수·업로드 가능 여부·남은 일일 횟수를 제공한다. 일괄 요청당 RPC 최대 1회, 미설정 시 null과 기존 서버 정책을 사용한다.
- MAIN/E 연결 · media.ts의 attach 내부에서 회원 변경 시 인스턴스를 교체한다. writerAssets({member: uid, current: () => currentMember()?.id ?? null, bucket: client.storage.from("wiki-media"), storage: sessionStorage, rpc: client})를 한 번 생성한다. SQL 활성화 전에는 rpc를 생략한다. 공개 확인 후 await manager.send(batch)의 replacements를 본문에 일괄 적용한다. manager.preview(file, signal)은 비동기이며 제거 시 close()를 호출한다. 기존 이력 응답으로 manager.index(title, rows)를 호출하고 references(url), history(filename), remove(filename, revision)을 사용한다. remove는 논리 삭제만 한다.
- 검증 · modules/AA/{assets,preview,references,writer}.test.mjs 포함 node --test modules/AA/*.test.mjs 총 14건 통과. tsc --noEmit --strict --target esnext --moduleResolution bundler --allowImportingTsExtensions modules/AA/*.ts 통과.
- 한계 · 공유 화면과 운영 DB는 미변경이다. 브라우저·실제 버킷·SQL 실행은 검증하지 않았다. 저장소는 기기·탭 범위이고 원격 삭제나 타 기기 변경은 자동 동기화되지 않는다. 같은 파일명은 같은 버전 계열이다. 부분 전송 실패 시 성공분은 캐시에 남는다. 참조는 공급된 이력 범위이며 물리 삭제 근거가 아니다. 서명은 코덱 재생을 보증하지 않는다. 공개 URL의 서버 읽기 제한은 별도 비공개 버킷이 필요하다. RPC는 전체 프로젝트 여유 공간을 추정하지 않는다.

## ROUND2-4

- 독립 검토 ID `/root/aa_round2_4`. 기본 bundler 설정에서 writer.ts의 확장자 포함 import가 TS5097 오류 4건을 일으키는 문제를 재현했다.
- modules/AA/writer.ts에서 확장자를 제거했다. modules/AA/writer.test.mjs는 Node에서 해당 모듈을 불러오는 동안에만 확장자를 해석한다.
- `tsc --noEmit --strict --target esnext --moduleResolution bundler modules/AA/*.ts` 통과. Node 24에서 `node --test modules/AA/*.test.mjs` 14건 통과.
- media.ts의 직접 업로드 경로 교체는 MAIN/E 연동 대기다. 브라우저·외부 통신·DB·배포 작업 없음.
