# AI피셜

여러 사람이 같은 방에 참여해 답변·사진·투표를 제출하고, 서버 권위 규칙과 AI 판정으로 순위를 만드는 iOS 파티게임이다.

현재 브라우저 플레이테스트에서 선택할 수 있는 게임은 **ACT(`AI 연기대결`)와 BAL(`지옥의 밸런스게임`) 두 개뿐**이다. SAL(`이걸 살리네`), LIAR(`직업 라이어`), RHY(`딸기당근수박참외메론`)는 제품 후보에서 제외됐으며 선택 화면과 신규 라운드 시작에서 차단한다. 이번 RHY 제거 배포 직전에 진행 중이던 최대 6시간 수명의 방을 깨뜨리지 않도록 RHY 서버·snapshot 호환 코드는 drain 기간에만 남기고, 신규 시작 경로는 fail-closed로 유지한다. 개발 모드에서는 방 생성, 1~8명 참가, WebSocket 로비, 수동 게임 선택·전환, ACT 카메라 촬영·로컬 비공개 R2 업로드·Gemini 사진 판정·15초 결과 공개·삭제, BAL 비공개 선택·변론·Gemini 판정, 누적 순위, 나가기·방장 자동 이전·재입장, 방장 종료 후 고정되는 공동 최종 순위를 시험할 수 있다. BAL은 1인 또는 다인 만장일치일 때 AI가 반대편 주장을 만들고 참가자들의 한 줄 반박을 평가한다. 1인 완화와 만장일치 AI 상대 규칙은 브라우저 플레이테스트용 실험이며, 유지하기로 확정하면 현재 동결 v0.11 규칙 계약을 별도 개정해야 한다. 활성 덱은 ACT 40장·BAL 60장이며 같은 방에서는 게임별 최근 20장이 다시 나오지 않는다. 사진 경로는 브라우저 알파용 수직 프로토타입이며 production two-request upload·독립 safety provider·App Attest를 대체하지 않는다. Production 설정은 계속 fail-closed다.

SwiftUI 클라이언트는 활성 게임 ACT·BAL의 입장, 초대, 로비, 제한시간, 제출, 판정, 결과, 누적 순위와 재접속 흐름을 같은 backend snapshot에 연결한다. drain 기간에는 배포 직전 RHY 방을 복구할 수 있는 decode·화면 호환만 유지한다. 신규 규칙은 브라우저에서 먼저 플레이테스트하고, 확정된 snapshot fixture를 추가한 뒤 iOS 표현 계층에 연결하는 순서로 개발한다.

## 현재 권위 기준

- 규범 문서: [`docs/baseline/v0.11`](docs/baseline/v0.11)
- snapshot aggregate SHA-256: `4cdbb14abdb64435b8be4b02da136304767ac5060a6f56aeb24a241b68f91a0c`
- P1 종결 보고서: [`docs/audits/P1_CLOSURE_REPORT.md`](docs/audits/P1_CLOSURE_REPORT.md)
- 최종 전달팩: [`docs/releases/AI피셜_v0.11_FINAL_SPEC_PACK.zip`](docs/releases/AI피셜_v0.11_FINAL_SPEC_PACK.zip)

`docs/history`의 문서는 역사 기록이며 구현 기준으로 사용하지 않는다.

## 예정 구조

```text
apps/ios/            SwiftUI iOS 앱(Xcode/macOS에서 생성)
backend/             Cloudflare Worker와 Durable Object 모듈
contracts/           이벤트·상태·결과의 언어 중립 계약
tests/fixtures/      규범 문서에서 파생한 golden/fault fixture
scripts/             명세 동결 검증 도구
docs/                baseline, 감사, 역사 원본, 릴리스
```

초기 backend는 하나의 Worker 배포 단위 안에 Room, AbuseGate, CostGate, UploadLifecycle, EvidenceCoordinator를 분리한 모듈형 모놀리스로 시작한다. 각 Durable Object의 쓰기 권위와 저장소 경계는 State/Data 계약을 따른다.

## 브라우저 프로토타입 실행

Node 22 이상에서 다음을 실행하고 `http://localhost:8787`을 연다.

```sh
npm run dev:browser
```

첫 탭에서 방을 만들면 혼자서도 두 게임의 전체 흐름을 시험할 수 있다. 여러 명 흐름은 새 탭이나 다른 기기에서 방 코드로 참가해 확인한다. BAL은 2명부터 서로 다른 쪽을 선택해 각자 한 문장씩 변론하면 정상 AI 재판과 순위가 진행된다. 전원이 같은 쪽을 선택하면 AI가 반대편 주장을 제시하고, 참가자들이 다시 한 문장으로 반박하면 최우수 반박 5개·나머지 유효 반박 1개로 별을 지급한다. 방장이 게임을 직접 고르고 라운드를 진행하면 결과와 누적 별점이 표시된다. 결과 화면에서는 같은 게임을 반복하거나 게임 목록으로 돌아갈 수 있다. 이 개발 경로와 고정 키는 로컬 테스트 전용이다.

지인과 서로 다른 휴대폰에서 시험할 때는 [플레이테스트 배포 절차](docs/PLAYTEST_DEPLOYMENT.md)를 사용한다. 새로고침 복귀, 방 코드 초대 링크, 모바일 공유, 재연결 backoff, 성인 확인과 무료 Gemini 데이터 사용 고지가 포함되어 있다. 별도 접근 암호는 없으므로 배포 URL 자체는 공개 접근 가능하다.

## 구현·출시 시작 순서

1. [`docs/BASELINE_APPROVAL.md`](docs/BASELINE_APPROVAL.md)의 Product Owner 승인을 기록한다.
2. Readiness A2의 저장소·변경통제·safe-default 항목을 완료한다.
3. `python3 scripts/verify_spec.py`로 동결 snapshot을 확인한다.
4. 현재 브라우저 프로토타입으로 ACT/BAL 규칙과 파티 흐름을 플레이테스트한다.
5. B gate를 통과한 뒤 production admission과 실제 Gemini를 연결한다.

## 로컬 환경 주의

현재 작업 환경은 Linux이며 Node/npm은 있지만 Swift와 Xcode가 없다. backend와 계약·fixture 작업은 여기서 가능하고, 실제 iOS Xcode 프로젝트 생성·서명·시뮬레이터 검증은 macOS/Xcode 환경에서 진행해야 한다.

최신 backend 도구는 Node 22 이상을 사용한다. 시스템 Node가 낮으면 Node 22 환경에서 `npm install` 후 `npm run check`를 실행한다.
