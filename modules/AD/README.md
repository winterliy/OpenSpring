# OpenSpring 로컬 복원 훈련

저장소 루트에서 Node 24로 실행한다. 합성 자료 또는 승인된 비식별 표본만 사용한다. 별도 의존성 설치나 GitHub, Supabase, 브라우저 저장소 연결이 필요 없다.

```sh
node --test modules/AD/*.test.mjs
node modules/AD/measure.mjs
printf '%s' '{"format":"os-v1","items":[["draft:연습","첫 문장"]]}' | node --disable-warning=ExperimentalWarning modules/AD/drill.mjs
```

## 입력과 결과

- 표준 입력은 작업공간에서 내보낸 os-v1 JSON 또는 표별 행 목록이다. 예를 들어 `{"wiki_current":[{"title":"문서","revision":1}],"wiki_archive":[]}`를 사용할 수 있다. JSON 객체의 키는 중복 없이 구성하고 큰 정수·정밀 소수는 문자열로 전달한다.
- 원본을 한 번 읽고 gzip 압축과 SHA-256 체크섬을 담은 os-drill-v1 사본을 메모리에서 만든다. 별도 보관한 `snapshot(fromExport(data))` 결과를 검증하려면 `node modules/AD/drill.mjs 사본경로 < 원본경로`로 실행한다. 같은 시점의 독립적인 원본이 필요하다. 체크섬은 우발적 손상 확인용이며 압축된 내용도 민감 자료로 다룬다.
- 원본은 16 MiB, 사본은 32 MiB, 압축 해제는 16 MiB까지다. os-v1은 기존 12,000,000바이트와 5,000항목 제한을 따르고 키 중복도 거부한다.
- 무결성을 확인한 뒤 격리된 메모리 SQLite에 순서대로 넣고 한 번에 읽어 표·행 수·순서·내용을 대조한다. 빈 표도 확인한다. 종료 시 DB를 폐기한다. 결과 counts는 원본 표 순서대로 표시하고 추가 표는 뒤에 붙인다. null은 표 누락을 뜻한다.
- 출력에는 시각·유형·경보 여부·건수만 포함한다. 원본·사본·경로·예외·계정·토큰·제목은 로그나 저장소에 남기지 않는다. Node 자체 실험 경고는 위 예시처럼 분리할 수 있다.

## 경보와 복구

| 종료 코드 | 의미 | 조치 |
| --- | --- | --- |
| 0 | restore_ok | 훈련 시간과 검증 표 수만 기록한다. 원본 자체의 완전성까지 입증하지 않는다. |
| 1 | restore_failed | 후속 반영을 중단한다. 입력 크기, 형식, 사본 읽기 권한과 무결성을 점검한다. |
| 2 | mismatch | 누락·중복·변경 가능성이 있다. 원본 시점과 행 순서를 확인하고 직전 정상 사본으로 다시 대조한다. |

실패 시 같은 자료를 덮어쓰지 않는다. MAIN에 유형과 시각·건수만 인계하고 복구 승인 전까지 운영 반영을 보류한다. 실패 자료를 격리하고 정상 사본으로 재현한 뒤 원인과 재발 방지책을 기록한다. 경보는 로컬 종료 코드와 JSON으로만 전달한다.

이 훈련은 행 데이터의 왕복을 검증한다. 운영 PostgreSQL의 스키마·제약·RLS·인증·첨부 원본·시점 복구는 MAIN이 별도 승인된 격리 환경에서 점검해야 한다. 주기적인 백업 생성이나 외부 발송은 수행하지 않는다.

## 측정 기준

measure.mjs는 합성 문서 1,000건으로 건수 조회와 원문 조회를 따로 하는 모의 기준선과 한 번 읽는 방식의 호출 수를 비교한다. 크기는 원문 JSON과 압축 사본의 UTF-8 바이트다. 반복 문구가 많으므로 실제 데이터의 압축률과 다를 수 있다. 운영 트래픽을 측정하지 않는다.

## 사본 생성과 주기 점검

Node 24에서 승인된 비식별 원본과 접근이 제한된 로컬 경로만 사용한다. 저장소 안에는 백업을 두지 않는다. 아래 경로 변수는 실행자가 지정한다.

```sh
node modules/AD/pack.mjs "$ARCHIVE" < "$SOURCE"
node --disable-warning=ExperimentalWarning modules/AD/drill.mjs "$ARCHIVE" < "$SOURCE"
```

pack은 사본을 메모리에서 대조한 뒤 대상 디렉터리에 소유자 전용 파일로 기록하고 동기화한다. 하드 링크로 완성된 파일을 공개하므로 같은 이름이 이미 있거나 링크를 지원하지 않으면 실패한다. 압축은 암호화가 아니다. 파일 생성 실패 시 권한과 남은 공간을 확인하고 기존 파일은 보존한다.

복구 점검 결과를 장기 실행하는 `node modules/AD/monitor.mjs`의 표준 입력에 한 줄당 JSON 한 건으로 보낸다. 실패는 표준 오류에 나오므로 호출 측이 두 스트림을 함께 읽는다. 종료 코드는 원래 drill 프로세스에서 별도 수집한다. 한 프로세스에 한 백업 계열만 연결한다.

- restore_failed 또는 mismatch가 반복되면 최초 한 번 기록하고 성공 후 restore_recovered를 남긴다.
- 스케줄러에서 검증된 사본의 생성 시각을 밀리초 단위 backupAt으로 지정해 check 이벤트를 주기적으로 전달한다. 사본 시각이 없거나 24시간 이상 지났으면 backup_stale, 최신 사본 확인 후 backup_fresh가 발생한다. 기준을 바꾸려면 alerts.mjs의 createMonitor에 maxAgeMs를 지정한다.
- 스케줄러·외부 발송은 포함하지 않는다. 프로세스를 다시 시작하면 마지막 검증 시각을 다시 전달한다. 성공만 이어지면 출력이 없을 수 있다.

```sh
printf '%s\n' '{"type":"restore_failed"}' '{"type":"restore_failed"}' '{"type":"restore_ok"}' '{"type":"check","backupAt":0}' | node modules/AD/monitor.mjs
```
