# U · 상거래


## OS-U-001~003 · REVIEW · 모듈 단위

- 경로 `~/OpenSpring-forks/U` · 브랜치 `fork/U` · 시작 `8abaec8`. 하위 검토자 `/root/review`가 읽기 전용으로 상품 가격 첫 줄, 상품 외부 링크 차단, 기부·멤버십의 portal_entries 저장 제한을 확인했다.
- 변경 파일은 `modules/U/commerce.ts`, `modules/U/commerce.test.mjs`, 이 인계서다. 옵션·재고·품절 표시와 판매자 수정안, 광고 클릭률, 제공된 등급별 혜택 선택, 기부 계획 잔액과 결제 거부 함수를 제공한다. GitHub와 외부 호출은 없다.
- Node 24에서 `node modules/U/commerce.test.mjs` 통과. 재고 범위·중복·비판매자·무변경·광고 노출 0·기부·결제 차단 검사. 합성 상품 100건의 재고 전용 JSON은 전체 필드 19,291바이트에서 5개 필드 13,591바이트로 감소했다. 중복 입력 200건을 100건으로 처리했다. 건별 재조회 가정 100회 대비 기존 행 재사용은 추가 조회 0회다. 운영 트래픽 측정값이 아니다.
- MAIN 연결 요청. publish.ts 상세에서 이미 읽은 상품을 stockPanel(host,row)에 전달하고, 판매자 편집 시 sellerPatch 결과가 있을 때만 id·author·updated_at 조건과 서버 RLS로 저장한다. 갱신 0건은 충돌 처리한다. 상품 resource는 빈 문자열을 유지하고 가격 첫 줄 아래에 ‘옵션 | 이름 | 재고’ 줄을 사용한다. 재고 전용 화면에서만 inventoryColumns 사용. 별도 SQL 변경 없음.
- 제한. 화면 연결·브라우저 검증·동시 수정 검증은 남았다. 광고 실측 집계, 멤버십 정책 및 기부 계획 저장은 MAIN 협의가 필요하다. 실제 결제·예매·송금은 연결하지 않는다. Git 쓰기·배포·운영 DB 작업 없음.

## ROUND2

fork/U · 기준 8abaec8 · REVIEW. 새 하위 작업자는 /root/seller, /root/ads, /root/donation이다. 네 번째 생성은 동시 한도에 걸려 U 담당이 통합·멤버십·예외 검증을 수행했다.

- OS-U-001 · modules/U/seller.ts에서 본인 상품만 펼칠 때 20건씩 id와 제목을 조회한다. 선택한 행만 상세를 읽고 다시 열 때 폼을 재사용한다. 판매자·서비스·행 ID·수정 시각을 대조하고 무변경 저장을 생략한다. 상품 링크는 비우며 충돌 시 덮어쓰지 않는다.
- OS-U-002 · modules/U/ads.ts에서 직접 입력한 광고 성과를 회원별 기기 저장·비교한다. modules/U/entry.ts는 사용자가 요청할 때만 공개 편집 건수를 HEAD로 조회해 0·5·20회 기준 기여 배지를 제공한다. 화면용 등급이며 권한 변경·유료 혜택·광고 자동 추적은 없다.
- OS-U-003 · modules/U/donate.ts의 회원별 기부 계획 수정·삭제, 목표 진행률과 잔액 표시를 구현했다. modules/U/commerce.ts의 결제 거부 유지. 송금·외부 결제 연결은 없다.
- MAIN은 shop, market, ads, membership, donate의 기존 화면 옆 전용 host에서 modules/U/entry.ts의 mount(host,{mode,query,userId})를 호출한다. userId는 현재 인증 UID다. 화면·사용자 전환 시 반환된 정리 함수를 호출하고 재마운트한다. 로그인하지 않은 경우 표시하지 않는다. 상품 상세의 구매자용 stockPanel은 기존 상품 행을 전달하여 필요 시 별도로 연결한다.
- 검증 · Node 24에서 node modules/U/commerce.test.mjs 및 node modules/U/edge.test.mjs 통과. 100건 합성 JSON 투영은 19,291→13,591바이트, 중복 200행→100행. 실제 네트워크 측정은 아니다. MAIN 의존성 경로를 임시 매핑한 tsc --noEmit 통과. GitHub 런타임 호출 없음. 브라우저·실계정·운영 DB 미검증. 광고·기부 계획·선택 배지는 기기 로컬에만 남아 공유 기기에서 별도 보호되지 않는다. MAIN에서 DOM·세션 전환·RLS 충돌 검증 필요.

## ROUND2-4

- 독립 검토자 `/root/round2_fourth`가 공개 상품 상세에서 구매자 재고 패널 호출이 누락된 점을 확인했다. 회원 전용 mount와 별도로 연결해야 한다.
- U는 modules/U/commerce.ts에 productDescription을 추가해 유효한 옵션 줄만 본문에서 분리하고 잘못된 줄은 보존한다. modules/U/edge.test.mjs 회귀 검사 및 commerce.test.mjs 통과.
- MAIN 요청 · publish.ts의 상품 상세에서 product인 경우에만 `text.textContent = productDescription(content)`를 사용하고 본문 바로 뒤에 `stockPanel(host, r)`을 한 번 호출한다. 두 함수는 modules/U/commerce.ts에서 가져온다. 비회원 포함, 기존 공개 행 재사용, 추가 조회 없음. publish.ts는 U 소유가 아니므로 호출부는 미변경이다.
