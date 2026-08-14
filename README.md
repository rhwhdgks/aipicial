# AI피셜

여러 사람이 같은 방에 참여해 답변·사진·투표를 제출하고, 서버 권위 규칙과 AI 판정으로 순위를 만드는 iOS 파티게임이다.

현재 브라우저 플레이테스트에서 선택할 수 있는 게임은 **ACT(`AI 연기대결`)와 BAL(`지옥의 밸런스게임`) 두 개뿐**이다. SAL(`이걸 살리네`), LIAR(`직업 라이어`), RHY(`딸기당근수박참외메론`)는 제품 후보에서 제외됐으며 선택 화면과 신규 라운드 시작에서 차단한다. 이번 RHY 제거 배포 직전에 진행 중이던 최대 6시간 수명의 방을 깨뜨리지 않도록 RHY 서버·snapshot 호환 코드는 drain 기간에만 남기고, 신규 시작 경로는 fail-closed로 유지한다.

개발 모드에서는 방 생성, 1~8명 참가, WebSocket 로비, 수동 게임 선택·전환, ACT 카메라 촬영·서버 비공개 R2 업로드·Gemini 사진 판정·15초 결과 공개·삭제, BAL 비공개 선택·변론·Gemini 판정, 누적 순위, 나가기·방장 자동 이전·재입장, 방장 종료 후 고정되는 공동 최종 순위를 시험할 수 있다. 방장은 아무도 입력하기 전 ACT/BAL 카드를 판당 한 번만 교체할 수 있고, 판정 후에는 서버 시각 기준 3초 카운트다운 뒤 낮은 점수부터 공동 순위를 같은 시간선에 공개한다. ACT 1인판은 AI 평가 흐름만 확인하는 연습판으로 누적 점수를 지급하지 않고, 2인 이상부터 정상 순위 점수를 지급한다. 실제 음식·뜨거운 물건 같은 소품은 사용하지 않고 표정과 포즈로만 표현한다. BAL은 30초 동안 받은 각 의견을 개인별로 AI 평가한다. 양쪽이 갈리면 유효 선택자 전원의 개인 AI 점수를 진영별 평균 내 승패를 정하고, 한쪽으로 모이면 진영 승패 없이 개인 의견만 점수순으로 세운다. 진영 인원수 합계나 숨은 표본은 사용하지 않으며, 변론이 하나 이상 제출되면 나머지 미제출자는 0점으로 평균에 포함한다. 1인 BAL도 흐름 확인용 연습판으로 누적 점수에 반영하지 않는다. 이 1인 연습과 한쪽 선택의 개인 의견 순위 규칙은 브라우저 플레이테스트용 실험이며, 유지하기로 확정하면 현재 동결 v0.11 규칙 계약을 별도 개정해야 한다.

Gemini 판정은 점수와 점수 구간에 맞는 건조하고 독한 AI 한줄평을 한 응답으로 받는다. 낮은 점수는 제출물의 허점을 날카롭게 놀리고 높은 점수는 마지못해 인정하는 톤이다. 서버는 합계·구간과 금지 표현을 검사하고 불일치하면 같은 톤의 고정 문구로 대체한다. 사람 자체를 공격하지 않으며, ACT 한줄평은 표정·시선·손·상반신 자세 같은 연기 단서만 허용한다. 이 자유 한줄평 역시 동결 v0.11의 고정 template 계약과 다른 플레이테스트 실험이다.

진행 중인 라운드에 새로 들어온 참가자는 그 판의 관전자다. ACT 사진 촬영·열람과 BAL 선택·변론은 서버와 클라이언트에서 모두 차단하며, 로비로 돌아온 뒤 다음 라운드부터 참가한다.

활성 덱은 ACT 40장·BAL 30장이며 같은 방에서는 게임별 최근 20장이 다시 나오지 않는다. ACT는 전면 카메라 한 컷에서 얼굴·손·상반신만으로 읽히도록 플레이테스트 문구를 별도 등록하고, 소품·전신 동작·이전 장면을 알아야만 이해되는 문구는 사용하지 않는다. BAL은 17장 `ROMANCE`와 그 밖의 분류 13장을 명시하고, 가능한 동안 `ROMANCE` 분류가 연속 등장하지 않게 한다. 사진 경로는 브라우저 알파용 수직 프로토타입이며 production two-request upload·독립 safety provider·App Attest·즉시 삭제 및 신고 흐름을 대체하지 않는다. 이 항목들을 구현하기 전에는 App Store 출시용 사진 기능으로 간주하지 않으며 production 설정은 계속 fail-closed다.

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

첫 탭에서 방을 만들면 혼자서도 두 게임의 전체 흐름을 연습판으로 시험할 수 있다. 여러 명 흐름은 새 탭이나 다른 기기에서 방 코드로 참가해 확인한다. ACT는 사진 업로드를 참가자당 최대 두 번 시도할 수 있고, 결과 사진은 서버 마감과 함께 최대 15초만 보인다. BAL은 30초 동안 자기 선택을 옹호하거나 상대 선택지의 약점을 찌르는 한 문장을 받으며, AI는 두 방식을 동등한 변론으로 평가한다. 참가자가 아닌 선택지와 그 조건만 비판할 수 있다. 서로 다른 쪽이 있으면 진영별 개인 점수 평균으로 승패를 정하고, 유효 선택이 같은 쪽으로 모이면 진영 승패 없이 의견을 AI 점수순으로 세워 최고 의견 5점·나머지 유효 의견 1점을 지급한다. 변론은 하나 이상 도착하면 판정을 계속하고 미제출자는 0점으로 처리한다. 방장이 게임을 직접 고르고 라운드를 진행하면 결과와 누적 점수가 표시된다. 결과 화면에서는 같은 게임을 반복하거나 게임 목록으로 돌아갈 수 있다. 이 개발 경로와 고정 키는 로컬 테스트 전용이다.

지인과 서로 다른 휴대폰에서 시험할 때는 [플레이테스트 배포 절차](docs/PLAYTEST_DEPLOYMENT.md)를 사용한다. 새로고침 복귀, 방 코드 초대 링크, 모바일 공유, 재연결 backoff, 성인 확인과 무료 Gemini 데이터 사용 고지가 포함되어 있다. 별도 접근 암호는 없으므로 배포 URL 자체는 공개 접근 가능하다.
계정 활성화 뒤 연결할 익명 운영 지표의 필드·보관·쿼리 계약은 [플레이테스트 메트릭](docs/PLAYTEST_METRICS.md)을 따른다. 현재 배포는 Analytics Engine 계정 활성화가 확인될 때까지 지표 기록을 건너뛴다.

## 구현·출시 시작 순서

1. [`docs/BASELINE_APPROVAL.md`](docs/BASELINE_APPROVAL.md)의 Product Owner 승인을 기록한다.
2. Readiness A2의 저장소·변경통제·safe-default 항목을 완료한다.
3. `python3 scripts/verify_spec.py`로 동결 snapshot을 확인한다.
4. 현재 브라우저 프로토타입으로 ACT/BAL 규칙과 파티 흐름을 플레이테스트한다.
5. B gate를 통과한 뒤 production admission과 실제 Gemini를 연결한다.

## 로컬 환경 주의

현재 작업 환경은 Linux이며 Node/npm은 있지만 Swift와 Xcode가 없다. backend와 계약·fixture 작업은 여기서 가능하고, 실제 iOS Xcode 프로젝트 생성·서명·시뮬레이터 검증은 macOS/Xcode 환경에서 진행해야 한다.

최신 backend 도구는 Node 22 이상을 사용한다. 시스템 Node가 낮으면 Node 22 환경에서 `npm install` 후 `npm run check`를 실행한다.
