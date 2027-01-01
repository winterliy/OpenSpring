# AD · 운영 복구


## OS-AD-001 · OS-AD-002 · REVIEW

- 작업 위치 `~/OpenSpring-forks/AD` · `fork/AD` · 기준 `8abaec8`. MAIN 통합 대기.
- 독립 검토 에이전트 ID `/root/ad_review`가 복원 격리·손상·행 누락·중복·비식별 경보 등 8개 테스트를 작성하고 통과했다. 하위 재배정 없음.
- 변경 파일은 `modules/AD/recovery.mjs`, `modules/AD/drill.mjs`, `modules/AD/measure.mjs`, `modules/AD/drill.test.mjs`, `modules/AD/review.test.mjs`, `modules/AD/README.md`, `coordination/handoffs/AD.md`다.
- 작업공간 os-v1 및 표 단위 JSON을 읽어 압축 사본의 무결성을 확인하고 메모리 SQLite에 복원한다. 원본과 행 수·순서·내용을 대조한다. 개인 정보와 원본 오류를 제외한 로컬 경보, 복구 절차와 중단 기준을 추가했다.
- Node 24.21.0에서 `node --test modules/AD/*.test.mjs` 12건 통과. CLI 합성 초안 1건 성공, 잘못된 JSON은 종료 1, 표 1건과 빈 사본 간 대조는 종료 2와 경보를 확인했다. `git diff --check` 통과.
- `node modules/AD/measure.mjs` 합성 문서 1,000건에서 모의 기준선 2회 조회를 1회로 줄였다. 원문 512,691바이트, 압축 사본 15,365바이트였다. 실제 전송·운영 조회는 없으며 신규 도구에 GitHub 런타임 의존성이 없다.
- MAIN 요청은 필요시 Node 24 테스트를 CI에 추가하는 것이다. 공통 화면과 마이그레이션 변경 없음. 통합 취소 시 도구와 테스트 연결만 해제한다. 운영 PostgreSQL·권한·스토리지·외부 경보 및 대규모 복원은 미검증이다. 실제 사본과 개인 경로는 공개 로그에 싣지 않는다.

## ROUND2

- REVIEW · fork/AD · 8abaec8. 기존 인계 보존. 하위 ID는 /root/alerts (경보 구현), /root/validation (입력 검증), /root/packtest (저장·복원 검증), /root/review2 (통합 검토)다. 동시 한도에 맞춰 네 번째 검토를 순차 실행했다.
- OS-AD-001 · modules/AD/ 아래 pack.mjs, input.mjs, recovery.mjs, drill.mjs, pack.test.mjs, validation.test.mjs. 사본 생성·소유자 전용 저장·기존 파일 보존·손상 및 중복 키·숫자 손실 거부와 SQLite 격리 복원 대조를 연결했다.
- OS-AD-002 · 같은 폴더의 alerts.mjs, alerts.test.mjs, monitor.mjs, monitor.test.mjs, README.md. 장애 중복 억제, 복구, 만료·정상 전환 및 비식별 기록 구현. 시각 없는 이벤트에서 과거 검증 시각을 유지하도록 수정했다.
- Node 24로 node --test modules/AD/*.test.mjs 22건 통과. node modules/AD/measure.mjs 합성 1,000건에서 조회 2→1회, 원문 512,691→사본 15,365바이트. GitHub 및 외부 전송 없음. git diff --check 통과.
- MAIN은 Node 24 전용 로컬 검사로 통합한다. 장애 발생 시 drill의 stderr까지 수집하고 원래 종료 코드를 보존한다. 셸 파이프 사용 시 set -o pipefail 및 --disable-warning=ExperimentalWarning, 2>&1 적용. 주기 점검은 백업 계열별 monitor에 마지막 검증 사본 생성 시각을 check로 공급한다. 경보 상태는 메모리 전용이다. 외부 알림·자동 스케줄러·운영 PostgreSQL/RLS·첨부 자산 복구는 적용하거나 검증하지 않았다. 통합 취소 시 로컬 도구 호출을 해제한다.
